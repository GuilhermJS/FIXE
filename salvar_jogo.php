<?php
header('Content-Type: application/json');


if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['erro' => true, 'mensagem' => 'Método não permitido']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);
if (!$data || empty($data['codigo']) || empty($data['jogo'])) {
    http_response_code(400);
    echo json_encode(['erro' => true, 'mensagem' => 'Dados inválidos']);
    exit;
}

$codigo = $data['codigo'];
$jsonJogo = json_encode($data['jogo'], JSON_UNESCAPED_UNICODE);

require 'db.php';

function garantirTabelaJogos(mysqli $mysqli) {
    $sql = "CREATE TABLE IF NOT EXISTS jogos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        codigo VARCHAR(12) NOT NULL UNIQUE,
        json_jogo LONGTEXT NOT NULL,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
    if (!$mysqli->query($sql)) {
        http_response_code(500);
        echo json_encode(['erro' => true, 'mensagem' => 'Falha ao criar tabela jogos: ' . $mysqli->error]);
        exit;
    }
}

garantirTabelaJogos($mysqli);

// Verifica se já existe
$stmt = $mysqli->prepare('SELECT id FROM jogos WHERE codigo = ?');
if (!$stmt) {
    http_response_code(500);
    echo json_encode(['erro' => true, 'mensagem' => 'Falha ao preparar consulta: ' . $mysqli->error]);
    exit;
}
$stmt->bind_param('s', $codigo);
$stmt->execute();
$stmt->store_result();

if ($stmt->num_rows > 0) {
    // Atualiza jogo existente
    $stmt->close();
    $stmt = $mysqli->prepare('UPDATE jogos SET json_jogo = ? WHERE codigo = ?');
    if (!$stmt) {
        http_response_code(500);
        echo json_encode(['erro' => true, 'mensagem' => 'Falha ao preparar update: ' . $mysqli->error]);
        exit;
    }
    $stmt->bind_param('ss', $jsonJogo, $codigo);
    if (!$stmt->execute()) {
        http_response_code(500);
        echo json_encode(['erro' => true, 'mensagem' => 'Erro ao atualizar jogo: ' . $stmt->error]);
        exit;
    }
} else {
    // Insere novo jogo
    $stmt->close();
    $stmt = $mysqli->prepare('INSERT INTO jogos (codigo, json_jogo) VALUES (?, ?)');
    if (!$stmt) {
        http_response_code(500);
        echo json_encode(['erro' => true, 'mensagem' => 'Falha ao preparar insert: ' . $mysqli->error]);
        exit;
    }
    $stmt->bind_param('ss', $codigo, $jsonJogo);
    if (!$stmt->execute()) {
        http_response_code(500);
        echo json_encode(['erro' => true, 'mensagem' => 'Erro ao inserir jogo: ' . $stmt->error]);
        exit;
    }
}

$stmt->close();

echo json_encode([
    'erro' => false,
    'mensagem' => 'Jogo salvo com sucesso',
    'codigo' => $codigo
]);
