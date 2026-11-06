<?php
// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Marc Gandar
/**
 * QfA — Endpoint CH1
 * Ne pas modifier
 *
 * (07.10.2026 sécurité) La requête vers le PuB est SIGNÉE (qovi_sign.php) :
 * la clé privée du site ne quitte plus jamais ce serveur.
 *
 * (30.10.2026) Le type de clé « Login » est une CONSTANTE publique, la même
 * pour tous les sites (identifiant du TYPE de clé, pas une clé) : il n'est
 * plus demandé dans config.php. Seule la clé privée du site y reste.
 *
 * (02.11.2026) En cas d'échec, la réponse porte aussi « data » : le message
 * à afficher dans le composant (clé absente : 573 ; clé refusée : 651).
 */
require_once __DIR__ . '/../config.php';
require_once __DIR__ . '/qovi_sign.php';
session_start();

require_once __DIR__ . '/qovi_key.php'; // type de clé « Login » (constante publique)
header('Content-Type: application/json');

$input = json_decode(file_get_contents('php://input'), true);
$edr_s = filter_var($input['edr'] ?? '', FILTER_SANITIZE_EMAIL);
$rea_s = htmlspecialchars($input['rea'] ?? QFA_REA, ENT_QUOTES);

if (empty($edr_s)) {
    echo json_encode(['ok' => false, 'error' => 'Email obligatoire']);
    exit;
}

// Timestamp UTC
$ms    = round(microtime(true) * 1000);
$utc_s = gmdate('Y-m-d\TH:i:s.') . sprintf('%03d', $ms % 1000);

// ── UID de la transaction — équivalent DonneGUID(guidFormaté) ──────────────
// (04.10.2026 sécurité) tirage cryptographique (random_bytes), plus mt_rand.
function qfa_donne_guid_formate() {
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
    $h = bin2hex($b);
    return substr($h, 0, 8) . '-' . substr($h, 8, 4) . '-' . substr($h, 12, 4) . '-'
         . substr($h, 16, 4) . '-' . substr($h, 20, 12);
}
$act_u = qfa_donne_guid_formate(); // UID de la transaction


// ── Détection de la langue du navigateur ────────────────────────────────────
// Mapping QfA : 1=us, 2=fr, 3=de, 4=it, 5=sp
function qfa_detect_spk_i() {
    $map = ['en' => 1, 'fr' => 2, 'de' => 3, 'it' => 4, 'es' => 5];
    $accept = $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '';
    if (preg_match('/^([a-z]{2})/i', $accept, $m)) {
        $lang = strtolower($m[1]);
        if (isset($map[$lang])) { return $map[$lang]; }
    }
    return 1; // défaut : us
}
$spk_i = qfa_detect_spk_i();

// ── Extraction du SVG Sqr (logo de la marque) depuis _QfA.json local ───────
// Reproduit la logique WL : TableauCherche(Ind_ti, tcDichotomique, Svg_Sqr_ic)
// puis M_tj[position] dans la langue cible
function qfa_svg_for($code_i, $spk_i) {
    static $cfg = null;
    if ($cfg === null) {
        $path = __DIR__ . '/../res/_QfA.json';
        $cfg  = file_exists($path) ? json_decode(file_get_contents($path), true) : false;
    }
    if (!$cfg || empty($cfg['index']) || empty($cfg['Msg'])) { return ''; }

    $pos = array_search($code_i, $cfg['index'], true);
    if ($pos === false) { return ''; }

    $langIdx = $spk_i - 1; // Msg est 0-based, spk_i est 1-based
    if (!isset($cfg['Msg'][$langIdx])) { $langIdx = 0; } // repli sur la langue par défaut
    return $cfg['Msg'][$langIdx][$pos] ?? '';
}

$sqr_svg_s = qfa_svg_for(219, $spk_i);          // logo de la marque (centre du QR mobile)
$sqr_svg_b64_s = base64_encode($sqr_svg_s);     // pre-encode base64 (transport sur du b64)

// Construction du JSON CH1
$x_j = [
    'c' => [
        'Key' => ['U' => QOVI_KEY_LOGIN_US],
        'Sqr' => ['g' => $sqr_svg_b64_s, 'enc' => 'b64'],
    ],
    'g' => [
        'k' => [$spk_i, $spk_i, 1],
        'u' => $act_u,
        'p' => ['e' => $edr_s, 'r' => $rea_s],
        'h' => 'SiT',
        't' => [$utc_s, $utc_s],
    ],
];

// Appel API QfA — requête SIGNÉE, réponse vérifiée (qovi_sign.php)
$data = qovi_call('SiT_1_Edr', $x_j);

if (!$data) {
    echo json_encode(['ok' => false, 'error' => 'Réponse API invalide ou non signée',
                      'data' => qovi_err_drw($spk_i)]);
    exit;
}

// (04.10.2026 sécurité) La demande est MÉMORISÉE dans la session PHP de CE
// navigateur, sous l'identifiant de son canal CH2 (a.ChX.Prv.u, donné par le
// PuB), avec l'adresse demandée : go.php n'acceptera de finaliser que cette
// demande-là, et c'est cette adresse (vérifiée par le PuB) qui ouvrira la
// session — jamais celle que le navigateur renverrait.
$_SESSION['qfa_pending'] = array_filter($_SESSION['qfa_pending'] ?? [],
    fn($p) => ($p['t'] ?? 0) > time() - 600);
$nap_u = strtolower((string)($data['a']['ChX']['Prv']['u'] ?? ''));
if ($nap_u !== '') {
    $_SESSION['qfa_pending'][$nap_u] = ['edr' => $edr_s, 't' => time()];
}

echo json_encode(['ok' => true, 'data' => $data]);