
        let nfeData = null;
        let products = [];

        // Upload handlers
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('xmlFileInput');

        uploadArea.addEventListener('click', () => fileInput.click());

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0 && files[0].name.endsWith('.xml')) {
                handleXMLFile(files[0]);
            } else {
                showNotification('Por favor, selecione um arquivo XML válido!', 'danger');
            }
        });

        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleXMLFile(e.target.files[0]);
            }
        });

        // Parse XML NFe
        function handleXMLFile(file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const parser = new DOMParser();
                    const xmlDoc = parser.parseFromString(e.target.result, 'text/xml');
                    
                    // Check for parsing errors
                    const parserError = xmlDoc.querySelector('parsererror');
                    if (parserError) {
                        throw new Error('Erro ao fazer parse do XML');
                    }

                    parseNFe(xmlDoc);
                    showNotification('NFe importada com sucesso!', 'success');
                } catch (error) {
                    console.error('Erro ao processar XML:', error);
                    showNotification('Erro ao processar arquivo XML! Verifique se é uma NFe válida.', 'danger');
                }
            };
            reader.readAsText(file);
        }

        function parseNFe(xmlDoc) {
            // Extract NFe info
            const ide = xmlDoc.querySelector('ide');
            const emit = xmlDoc.querySelector('emit');
            const total = xmlDoc.querySelector('ICMSTot');

            nfeData = {
                numero: getXMLValue(ide, 'nNF'),
                serie: getXMLValue(ide, 'serie'),
                dataEmissao: formatDate(getXMLValue(ide, 'dhEmi')),
                emitente: getXMLValue(emit, 'xNome'),
                cnpj: formatCNPJ(getXMLValue(emit, 'CNPJ')),
                valorTotal: parseFloat(getXMLValue(total, 'vNF') || 0)
            };

            // Display NFe info
            document.getElementById('nfeNumero').textContent = nfeData.numero;
            document.getElementById('nfeSerie').textContent = nfeData.serie;
            document.getElementById('nfeData').textContent = nfeData.dataEmissao;
            document.getElementById('nfeEmitente').textContent = nfeData.emitente;
            document.getElementById('nfeCNPJ').textContent = nfeData.cnpj;
            document.getElementById('nfeTotal').textContent = formatCurrency(nfeData.valorTotal);

            // Extract products
            const detElements = xmlDoc.querySelectorAll('det');
            products = [];

            detElements.forEach((det, index) => {
                const prod = det.querySelector('prod');
                const product = {
                    index: index + 1,
                    codigo: getXMLValue(prod, 'cProd'),
                    ean: getXMLValue(prod, 'cEAN'),
                    nome: getXMLValue(prod, 'xProd'),
                    ncm: getXMLValue(prod, 'NCM'),
                    cfop: getXMLValue(prod, 'CFOP'),
                    unidade: getXMLValue(prod, 'uCom'),
                    quantidade: parseFloat(getXMLValue(prod, 'qCom') || 0),
                    valorUnitario: parseFloat(getXMLValue(prod, 'vUnCom') || 0),
                    valorTotal: parseFloat(getXMLValue(prod, 'vProd') || 0),
                    precoVenda: 0,
                    markup: 0,
                    margem: 0,
                    lucro: 0
                };
                products.push(product);
            });

            // Show products section
            document.getElementById('uploadCard').style.display = 'none';
            document.getElementById('nfeInfoSection').style.display = 'block';

            renderProducts();
            updateProgress();
        }

        function getXMLValue(parent, tagName) {
            if (!parent) return '';
            const element = parent.querySelector(tagName);
            return element ? element.textContent : '';
        }

        function renderProducts() {
            const tbody = document.getElementById('productsTableBody');
            tbody.innerHTML = '';

            products.forEach((product, index) => {
                const row = document.createElement('tr');
                if (product.precoVenda > 0) {
                    row.classList.add('completed');
                }

                row.innerHTML = `
                    <td><strong>${product.index}</strong></td>
                    <td><span class="code-badge">${product.codigo}</span></td>
                    <td>
                        <div><strong>${product.nome}</strong></div>
                        <div class="is-size-7 has-text-grey">
                            EAN: ${product.ean || 'N/A'} | NCM: ${product.ncm || 'N/A'}
                        </div>
                    </td>
                    <td class="has-text-centered">
                        <span class="tag is-info">${product.quantidade} ${product.unidade}</span>
                    </td>
                    <td class="has-text-right">
                        <strong>${formatCurrency(product.valorUnitario)}</strong>
                    </td>
                    <td class="has-text-right">
                        <strong>${formatCurrency(product.valorTotal)}</strong>
                    </td>
                    <td>
                        <input 
                            type="number" 
                            step="0.01" 
                            min="0"
                            class="product-input ${product.precoVenda > 0 ? 'filled' : ''}" 
                            value="${product.precoVenda || ''}"
                            placeholder="Digite o preço"
                            onchange="updateProduct(${index}, this.value)"
                            onfocus="this.select()"
                        >
                    </td>
                    <td class="has-text-centered">
                        ${product.precoVenda > 0 ? 
                            `<span class="calc-badge ${product.markup > 0 ? 'positive' : 'negative'}">
                                ${product.markup.toFixed(2)}%
                            </span>` : 
                            '<span class="has-text-grey">-</span>'
                        }
                    </td>
                    <td class="has-text-centered">
                        ${product.precoVenda > 0 ? 
                            `<span class="calc-badge ${product.margem > 0 ? 'positive' : 'negative'}">
                                ${product.margem.toFixed(2)}%
                            </span>` : 
                            '<span class="has-text-grey">-</span>'
                        }
                    </td>
                    <td class="has-text-right">
                        ${product.precoVenda > 0 ? 
                            `<strong class="${product.lucro > 0 ? 'has-text-success' : 'has-text-danger'}">
                                ${formatCurrency(product.lucro)}
                            </strong>` : 
                            '<span class="has-text-grey">-</span>'
                        }
                    </td>
                `;

                tbody.appendChild(row);
            });

            updateSummary();
        }

        function updateProduct(index, precoVenda) {
            const product = products[index];
            product.precoVenda = parseFloat(precoVenda) || 0;

            if (product.precoVenda > 0) {
                // Markup = ((Preço Venda - Custo) / Custo) * 100
                product.markup = ((product.precoVenda - product.valorUnitario) / product.valorUnitario) * 100;
                
                // Margem = ((Preço Venda - Custo) / Preço Venda) * 100
                product.margem = ((product.precoVenda - product.valorUnitario) / product.precoVenda) * 100;
                
                // Lucro = Preço Venda - Custo
                product.lucro = product.precoVenda - product.valorUnitario;
            } else {
                product.markup = 0;
                product.margem = 0;
                product.lucro = 0;
            }

            renderProducts();
            updateProgress();
        }

        function updateProgress() {
            const total = products.length;
            const filled = products.filter(p => p.precoVenda > 0).length;
            const percentage = total > 0 ? (filled / total) * 100 : 0;

            document.getElementById('progressText').textContent = `${filled} de ${total} produtos`;
            document.getElementById('progressBar').style.width = percentage + '%';
            document.getElementById('progressBar').textContent = percentage.toFixed(0) + '%';
        }

        function updateSummary() {
            const totalProducts = products.length;
            const totalCost = products.reduce((sum, p) => sum + p.valorTotal, 0);
            const totalRevenue = products.reduce((sum, p) => sum + (p.precoVenda * p.quantidade), 0);
            const totalProfit = totalRevenue - totalCost;
            
            const productsWithPrice = products.filter(p => p.precoVenda > 0);
            const avgMargin = productsWithPrice.length > 0 
                ? productsWithPrice.reduce((sum, p) => sum + p.margem, 0) / productsWithPrice.length 
                : 0;
            const avgMarkup = productsWithPrice.length > 0 
                ? productsWithPrice.reduce((sum, p) => sum + p.markup, 0) / productsWithPrice.length 
                : 0;

            document.getElementById('summaryTotalProducts').textContent = totalProducts;
            document.getElementById('summaryTotalCost').textContent = formatCurrency(totalCost);
            document.getElementById('summaryTotalRevenue').textContent = formatCurrency(totalRevenue);
            document.getElementById('summaryTotalProfit').textContent = formatCurrency(totalProfit);
            document.getElementById('summaryAvgMargin').textContent = avgMargin.toFixed(2) + '%';
            document.getElementById('summaryAvgMarkup').textContent = avgMarkup.toFixed(2) + '%';
        }

        function applyMarkupToAll() {
            const markup = prompt('Digite o percentual de markup a ser aplicado a todos os produtos (ex: 30 para 30%):');
            if (markup === null) return;

            const markupValue = parseFloat(markup);
            if (isNaN(markupValue) || markupValue < 0) {
                showNotification('Valor de markup inválido!', 'danger');
                return;
            }

            products.forEach((product, index) => {
                // Preço Venda = Custo * (1 + Markup/100)
                const precoVenda = product.valorUnitario * (1 + markupValue / 100);
                updateProduct(index, precoVenda.toFixed(2));
            });

            showNotification(`Markup de ${markupValue}% aplicado a todos os produtos!`, 'success');
        }

        function saveProducts() {
            const productsWithoutPrice = products.filter(p => p.precoVenda === 0);
            
            if (productsWithoutPrice.length > 0) {
                const confirm = window.confirm(
                    `Ainda há ${productsWithoutPrice.length} produto(s) sem preço de venda.\n\nDeseja continuar mesmo assim?`
                );
                if (!confirm) return;
            }

            const dataToSave = {
                nfe: nfeData,
                products: products,
                exportDate: new Date().toISOString()
            };

            const blob = new Blob([JSON.stringify(dataToSave, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `produtos_nfe_${nfeData.numero}_${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);

            showNotification('Produtos salvos com sucesso!', 'success');
        }

        function exportToExcel() {
            if (products.length === 0) {
                showNotification('Não há produtos para exportar!', 'warning');
                return;
            }

            // Prepare data
            const data = products.map(p => ({
                'Item': p.index,
                'Código': p.codigo,
                'Produto': p.nome,
                'EAN': p.ean,
                'NCM': p.ncm,
                'Quantidade': p.quantidade,
                'Unidade': p.unidade,
                'Custo Unitário': p.valorUnitario.toFixed(2),
                'Custo Total': p.valorTotal.toFixed(2),
                'Preço Venda': p.precoVenda > 0 ? p.precoVenda.toFixed(2) : '',
                'Markup (%)': p.precoVenda > 0 ? p.markup.toFixed(2) : '',
                'Margem (%)': p.precoVenda > 0 ? p.margem.toFixed(2) : '',
                'Lucro Unitário': p.precoVenda > 0 ? p.lucro.toFixed(2) : ''
            }));

            // Create workbook
            const ws = XLSX.utils.json_to_sheet(data);
            
            // Set column widths
            ws['!cols'] = [
                { wch: 6 },  // Item
                { wch: 12 }, // Código
                { wch: 40 }, // Produto
                { wch: 15 }, // EAN
                { wch: 10 }, // NCM
                { wch: 10 }, // Quantidade
                { wch: 10 }, // Unidade
                { wch: 15 }, // Custo Unitário
                { wch: 15 }, // Custo Total
                { wch: 15 }, // Preço Venda
                { wch: 12 }, // Markup
                { wch: 12 }, // Margem
                { wch: 15 }  // Lucro
            ];

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Produtos");

            // Download
            const fileName = `produtos_nfe_${nfeData.numero}_${new Date().toISOString().split('T')[0]}.xlsx`;
            XLSX.writeFile(wb, fileName);

            showNotification('Excel exportado com sucesso!', 'success');
        }

        function exportToCSV() {
            if (products.length === 0) {
                showNotification('Não há produtos para exportar!', 'warning');
                return;
            }

            // Header
            let csv = 'Item;Código;Produto;EAN;NCM;Quantidade;Unidade;Custo Unit.;Custo Total;Preço Venda;Markup (%);Margem (%);Lucro Unit.\n';

            // Data
            products.forEach(p => {
                csv += `${p.index};`;
                csv += `"${p.codigo}";`;
                csv += `"${p.nome}";`;
                csv += `"${p.ean}";`;
                csv += `"${p.ncm}";`;
                csv += `${p.quantidade};`;
                csv += `"${p.unidade}";`;
                csv += `${p.valorUnitario.toFixed(2)};`;
                csv += `${p.valorTotal.toFixed(2)};`;
                csv += `${p.precoVenda > 0 ? p.precoVenda.toFixed(2) : ''};`;
                csv += `${p.precoVenda > 0 ? p.markup.toFixed(2) : ''};`;
                csv += `${p.precoVenda > 0 ? p.margem.toFixed(2) : ''};`;
                csv += `${p.precoVenda > 0 ? p.lucro.toFixed(2) : ''}`;
                csv += '\n';
            });

            // Download
            const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `produtos_nfe_${nfeData.numero}_${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);

            showNotification('CSV exportado com sucesso!', 'success');
        }

        function resetImport() {
            if (confirm('Tem certeza que deseja fazer uma nova importação? Os dados atuais serão perdidos.')) {
                nfeData = null;
                products = [];
                document.getElementById('uploadCard').style.display = 'block';
                document.getElementById('nfeInfoSection').style.display = 'none';
                document.getElementById('xmlFileInput').value = '';
            }
        }

        // Utility functions
        function formatCurrency(value) {
            return new Intl.NumberFormat('pt-BR', {
                style: 'currency',
                currency: 'BRL'
            }).format(value);
        }

        function formatCNPJ(cnpj) {
            if (!cnpj) return '';
            return cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
        }

        function formatDate(dateString) {
            if (!dateString) return '';
            const date = new Date(dateString);
            return date.toLocaleDateString('pt-BR') + ' ' + date.toLocaleTimeString('pt-BR');
        }

        function showNotification(message, type = 'success') {
            const container = document.getElementById('notificationContainer');
            
            const notification = document.createElement('div');
            notification.className = `notification is-${type} notification-custom`;
            notification.innerHTML = `
                <button class="delete" onclick="this.parentElement.remove()"></button>
                <strong>${message}</strong>
            `;
            
            container.appendChild(notification);
            
            setTimeout(() => {
                notification.remove();
            }, 5000);
        }
    