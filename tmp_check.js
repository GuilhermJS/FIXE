
    const linhas = [];
    linhas.push('Aluno;Acertos;Total;%Acerto;Tempo;Data/Hora');

    cacheResultados.lista.forEach((r) => {
      const perc = ((r.acertos / r.total) * 100).toFixed(1) + '%';
      const tempo = formatarTempoSegundos(r.tempo_segundos);
      const data = new Date(r.criado_em).toLocaleString();

      const linha = [
        r.aluno_nome,
        r.acertos,
        r.total,
        perc,
        tempo,
        data
      ].map((v) => "").join(';');
      linhas.push(linha);
    });

    const blob = new Blob([linhas.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 
esultados_.csv;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);