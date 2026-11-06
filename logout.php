<?php
// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Marc Gandar
/**
 * QfA — Déconnexion
 * Drag & drop dans votre site — aucune modification nécessaire
 */
session_start();
$_SESSION = [];
session_destroy();
setcookie('qfa_session', '', ['expires' => time() - 3600, 'path' => '/', 'httponly' => true, 'samesite' => 'Strict']);
header('Location: index.php');
exit;
