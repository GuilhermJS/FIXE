<?php
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['erro' => true, 'mensagem' => 'Método não permitido']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

if (
    !$data ||
    empty($data['codigo_jogo']) ||
    empty($data['aluno_nome']) ||
    !isset($data['acertos']) ||
    !isset($data['total']) ||
    !isset($data['tempo_segundos'])
) {
    http_response_code(400);
    echo json_encode(['erro' => true, 'mensagem' => 'Dados inválidos']);
    exit;
}

$codigo = $data['codigo_jogo'];
$aluno = $data['aluno_nome'];
$acertos = (int)$data['acertos'];
$total = (int)$data['total'];
$tempo = (int)$data['tempo_segundos'];
$acertos_direto = isset($data['acertos_direto']) ? (int)$data['acertos_direto'] : 0;
$acertos_reforco = isset($data['acertos_reforco']) ? (int)$data['acertos_reforco'] : 0;
$erradas = isset($data['erradas']) ? (int)$data['erradas'] : max(0, $total - $acertos);
$usou_reforco = isset($data['usou_reforco']) ? (int)!!$data['usou_reforco'] : 0;
$detalhes = isset($data['detalhes']) ? json_encode($data['detalhes'], JSON_UNESCAPED_UNICODE) : null;

require 'db.php';

function colunaExiste(mysqli $mysqli, string $tabela, string $coluna): bool {
    $schema = $mysqli->query('SELECT DATABASE() AS db')->fetch_assoc()['db'] ?? '';
    $sql = "SELECT COUNT(*) AS total FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?";
    $stmt = $mysqli->prepare($sql);
    $stmt->bind_param('sss', $schema, $tabela, $coluna);
    $stmt->execute();
    $res = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return !empty($res['total']);
}

function garantirTabelaResultados(mysqli $mysqli) {
    $sql = "CREATE TABLE IF NOT EXISTS resultados (
        id INT AUTO_INCREMENT PRIMARY KEY,
        codigo_jogo VARCHAR(12) NOT NULL,
        aluno_nome VARCHAR(255) NOT NULL,
        acertos INT NOT NULL,
        total INT NOT NULL,
        tempo_segundos INT NOT NULL,
        acertos_direto INT NOT NULL DEFAULT 0,
        acertos_reforco INT NOT NULL DEFAULT 0,
        erradas INT NOT NULL DEFAULT 0,
        usou_reforco TINYINT(1) NOT NULL DEFAULT 0,
        detalhes_json LONGTEXT NULL,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_codigo (codigo_jogo)
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
    if (!$mysqli->query($sql)) {
        http_response_code(500);
        echo json_encode(['erro' => true, 'mensagem' => 'Falha ao criar tabela resultados: ' . $mysqli->error]);
        exit;
    }

    // Ajusta tabelas antigas adicionando colunas que faltarem
    $adds = [
        'acertos_direto INT NOT NULL DEFAULT 0',
        'acertos_reforco INT NOT NULL DEFAULT 0',
        'erradas INT NOT NULL DEFAULT 0',
        'usou_reforco TINYINT(1) NOT NULL DEFAULT 0'
    ];
    $colunas = ['acertos_direto','acertos_reforco','erradas','usou_reforco'];
    foreach ($colunas as $i => $col) {
        if (!colunaExiste($mysqli, 'resultados', $col)) {
            $alter = "ALTER TABLE resultados ADD COLUMN {$adds[$i]}";
            $mysqli->query($alter);
        }
    }
}

garantirTabelaResultados($mysqli);

$stmt = $mysqli->prepare('
    INSERT INTO resultados (codigo_jogo, aluno_nome, acertos, total, tempo_segundos, acertos_direto, acertos_reforco, erradas, usou_reforco, detalhes_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
');
$stmt->bind_param('ssiiiiiiis', $codigo, $aluno, $acertos, $total, $tempo, $acertos_direto, $acertos_reforco, $erradas, $usou_reforco, $detalhes);
$stmt->execute();
$stmt->close();

echo json_encode(['erro' => false, 'mensagem' => 'Resultado salvo com sucesso']);
