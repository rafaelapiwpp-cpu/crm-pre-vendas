/* Tema da página: claro por padrão. O escuro só vale quando a pessoa escolhe no botão do topo, e fica guardado neste navegador. */
try { if (localStorage.getItem('crm-tema') === 'escuro') document.documentElement.dataset.tema = 'escuro'; } catch { /* sem armazenamento: fica no claro */ }
