<?php
header('Content-Type: application/json');

$codigo = isset($_GET['codigo']) ? trim($_GET['codigo']) : '';

if ($codigo === '') {
    http_response_code(400);
    echo json_encode(['erro' => true, 'mensagem' => 'Código não informado']);
    exit;
}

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

$stmt = $mysqli->prepare('SELECT json_jogo FROM jogos WHERE codigo = ?');
$stmt->bind_param('s', $codigo);
$stmt->execute();
$stmt->bind_result($jsonJogo);

if ($stmt->fetch()) {
    $stmt->close();
    echo $jsonJogo; // já é um JSON do jogo
} else {
    $stmt->close();
    http_response_code(404);
    echo json_encode(['erro' => true, 'mensagem' => 'Jogo não encontrado']);
}
