<?php
// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Marc Gandar
/**
 * QfA — Endpoint Go (fin de login)
 * Ne pas modifier
 *
 * (04.10.2026 sécurité) La session n'est ouverte QUE si :
 *   1. la demande a été lancée par CE navigateur (ch1.php l'a mémorisée dans
 *      la session PHP sous l'identifiant de son canal CH2, g.nap) ;
 *   2. le PuB confirme (SiT_3_End) : requête SIGNÉE par le site (07.10.2026,
 *      la clé ne voyage plus), validation du mobile
 *      notée côté serveur, délai de 120 s, usage unique ;
 *   3. l'adresse est celle CONFIRMÉE par le PuB (a.Edr), jamais celle que
 *      le navigateur envoie.
 *
 * (18.11.2026, règle de Marc) Le COMPOSANT exécute o_SiT_3_End puis appelle
 * le callback du site qovi_on_result($edr, $go) — Go ou Ko — défini dans
 * config.php (défaut : api/qovi_session.php). Le site n'appelle jamais Qovi.
 */

require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/qovi_sign.php';
require_once __DIR__ . '/qovi_session.php';
session_start();
header('Content-Type: application/json');

function qfa_go_refus($msg) {
    echo json_encode(['ok' => false, 'error' => $msg]);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$g_j   = $input['g'] ?? null;
$nap_u = is_array($g_j) ? strtolower(trim((string)($g_j['nap'] ?? ''))) : '';

if ($nap_u === '' || !preg_match('/^[0-9a-f-]{32,36}$/', $nap_u)) {
    qfa_go_refus('Paramètre g manquant');
}

// 1. La demande doit avoir été lancée par CE navigateur (ch1.php)
$pending = $_SESSION['qfa_pending'][$nap_u] ?? null;
if (!$pending || ($pending['t'] ?? 0) < time() - 600) {
    qfa_go_refus('Demande inconnue pour ce navigateur. Recommencez la connexion.');
}

// 2. Le PuB confirme (SiT_3_End) — requête SIGNÉE, la clé ne quitte jamais le serveur
$x_j = [
    'g' => $g_j,
    'c' => [
        'Edr' => ['s' => $pending['edr']],
        'NaP' => ['u' => $nap_u],
    ],
];
$data = qovi_call('SiT_3_End', $x_j);
$a    = is_array($data) ? ($data['a'] ?? null) : null;
$go   = is_array($a) && ($a['ok'] ?? false) === true && !empty($a['Edr']);

// 3. Usage unique côté site aussi (Go comme Ko)
unset($_SESSION['qfa_pending'][$nap_u]);

if (!$go) {
    // Ko : AUCUNE session ; le callback reçoit l'adresse DEMANDÉE
    qovi_on_result((string)$pending['edr'], false);
    qfa_go_refus('Connexion refusée.');
}

// Go : session avec l'adresse CONFIRMÉE par le PuB
session_regenerate_id(true);
$email = (string)$a['Edr'];
$token = bin2hex(random_bytes(32));
$_SESSION['qfa_token'] = $token;
$_SESSION['qfa_email'] = $email;
$_COOKIE['qfa_session'] = $token; // qovi_user() répond déjà dans le callback

// Callback du site : choisit la page (null = défaut) ou refuse (false)
$redirect = qovi_on_result($email, true);
if ($redirect === false) {
    qovi_logout();
    qfa_go_refus('Connexion refusée par le site.');
}
$redirect = (is_string($redirect) && $redirect !== '') ? $redirect : QFA_REDIRECT_DEFAULT;
$_SESSION['qfa_redirect'] = $redirect;

// Cookie sécurisé
setcookie('qfa_session', $token, [
    'expires'  => time() + QFA_SESSION_TTL,
    'path'     => '/',
    'httponly' => true,
    'secure'   => true,
    'samesite' => 'Strict',
]);
echo json_encode(['ok' => true, 'url' => $redirect]);
