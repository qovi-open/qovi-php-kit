<?php
// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Marc Gandar
/**
 * Qovi — session du site et callback (18.11.2026)
 * Ne pas modifier : identique dans tous les kits PHP.
 *
 * Le composant fait tout le travail Qovi (o_SiT_1_Edr, o_SiT_3_End, contrôle
 * de la réponse du PuB). Le développeur du site n'écrit que DEUX choses :
 *   1. sa clé privée dans config.php ;
 *   2. (s'il le veut) le callback qovi_on_result() dans config.php.
 *
 * qovi_on_result(string $edr, bool $go)
 *   Appelé par api/go.php APRÈS o_SiT_3_End, une fois par connexion :
 *     $go = true  : Qovi a confirmé l'adresse $edr ; la session du kit est
 *                   déjà ouverte (qovi_user() renvoie $edr). Renvoyez la page
 *                   où envoyer l'utilisateur, null pour la page par défaut,
 *                   ou false pour REFUSER cette personne (le kit referme
 *                   alors la session).
 *     $go = false : Qovi a refusé (ou n'a pas répondu) ; $edr est l'adresse
 *                   DEMANDÉE, jamais une adresse confirmée ; aucune session
 *                   n'est ouverte ; la valeur renvoyée est ignorée.
 *   Si config.php ne le définit pas, le défaut ci-dessous s'applique :
 *   table $QFA_EDR_MAP, sinon QFA_REDIRECT_DEFAULT.
 *
 * qovi_user() : l'adresse de l'utilisateur connecté, ou null.
 *   À appeler en tête de chaque page privée :
 *     $email = qovi_user();
 *     if ($email === null) { header('Location: index.php'); exit; }
 */

if (!function_exists('qovi_on_result')) {
    function qovi_on_result(string $edr, bool $go) {
        global $QFA_EDR_MAP;
        if (!$go) return null;
        return $QFA_EDR_MAP[$edr] ?? null;
    }
}

function qovi_user(): ?string {
    if (session_status() === PHP_SESSION_NONE) session_start();
    $cookie = $_COOKIE['qfa_session'] ?? '';
    $stored = $_SESSION['qfa_token'] ?? '';
    if (!is_string($cookie) || !is_string($stored) || $cookie === '' || $stored === ''
        || !hash_equals($stored, $cookie)) {
        return null;
    }
    return (string)($_SESSION['qfa_email'] ?? '');
}

// Referme la session du kit (déconnexion, ou refus par le callback).
function qovi_logout(): void {
    if (session_status() === PHP_SESSION_NONE) session_start();
    $_SESSION = [];
    session_destroy();
    setcookie('qfa_session', '', ['expires' => time() - 3600, 'path' => '/', 'httponly' => true, 'samesite' => 'Strict']);
}
