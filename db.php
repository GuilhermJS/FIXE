<?php
// db.php - conexao unica com o MySQL (usando mysqli)

// Credenciais do easypanel (docker)
$DB_HOST = '104.248.228.83'; // Host externo
$DB_PORT = 3310;             // Porta externa
$DB_USER = 'TerraMilk';
$DB_PASS = 'TerraMilk@1234';
$DB_NAME = 'Frota';

$mysqli = new mysqli($DB_HOST, $DB_USER, $DB_PASS, $DB_NAME, $DB_PORT);

if ($mysqli->connect_errno) {
    http_response_code(500);
    echo json_encode([
        'erro' => true,
        'mensagem' => 'Falha na conexao com o banco: ' . $mysqli->connect_error
    ]);
    exit;
}

$mysqli->set_charset('utf8mb4');
?>
