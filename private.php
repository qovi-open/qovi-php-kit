<?php
// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Marc Gandar
/**
 * QfA — Page privée protégée
 * Drag & drop dans votre site — aucune modification nécessaire
 */
require_once __DIR__ . '/config.php';
session_start();

// Vérifie l'authentification
$token  = $_COOKIE['qfa_session'] ?? '';
$stored = $_SESSION['qfa_token']  ?? '';
$email  = $_SESSION['qfa_email']  ?? '';

if (empty($token) || empty($stored) || $token !== $stored) {
    // Non authentifié → redirige vers la page login
    header('Location: index.php');
    exit;
}
?>
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>QfA - Privé</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: Arial, sans-serif; background: #f5f5f5; color: #333; }
        .page { max-width: 600px; margin: 60px auto; padding: 40px; background: #fff; border-radius: 8px; box-shadow: 0 2px 12px rgba(0,0,0,0.1); text-align: center; }
        h1 { font-size: 1.8rem; margin-bottom: 16px; color: #222; }
        .email { display: inline-block; background: #eff6ff; color: #2563eb; padding: 6px 16px; border-radius: 20px; font-size: 0.95rem; margin-bottom: 32px; }
        .content { background: #f9fafb; border-radius: 6px; padding: 24px; margin-bottom: 32px; text-align: left; color: #555; line-height: 1.6; }
        .btn-logout { padding: 10px 28px; font-size: 0.95rem; background: #fff; color: #dc2626; border: 2px solid #dc2626; border-radius: 6px; cursor: pointer; }
        .btn-logout:hover { background: #dc2626; color: #fff; }
    </style>
</head>
<body>
<div class="page">
    <h1>Voici la page privée de</h1>
    <span class="email"><?php echo htmlspecialchars($email); ?></span>

    <div class="content">
        <p>Bienvenue dans votre espace privé.</p>
        <p>Remplacez ce contenu par le vôtre.</p>
    </div>

    <form method="get" action="logout.php">
        <button type="submit" class="btn-logout">Déconnexion</button>
    </form>
</div>
</body>
</html>
