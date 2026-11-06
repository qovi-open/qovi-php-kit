<?php
// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Marc Gandar
/**
 * QfA — Page d'accueil avec bouton Login
 * Drag & drop dans votre site — aucune modification nécessaire
 */
require_once __DIR__ . '/config.php';
session_start();

// Si déjà authentifié → redirige vers la page privée
if (!empty($_SESSION['qfa_token']) && !empty($_COOKIE['qfa_session'])
    && $_SESSION['qfa_token'] === $_COOKIE['qfa_session']) {
    $redirect = $_SESSION['qfa_redirect'] ?? QFA_REDIRECT_DEFAULT;
    header('Location: ' . $redirect);
    exit;
}
?>
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>QfA - Public</title>
    <link rel="icon" type="image/svg+xml" href="res/favicon.svg">
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: Arial, sans-serif; background: #f5f5f5; color: #333; }
        .page { max-width: 600px; margin: 60px auto; padding: 40px; background: #fff; border-radius: 8px; box-shadow: 0 2px 12px rgba(0,0,0,0.1); text-align: center; }
        h1 { font-size: 1.8rem; margin-bottom: 16px; color: #222; }
        p  { color: #666; margin-bottom: 32px; font-size: 1rem; }
        #qfa-btn-login { padding: 12px 32px; font-size: 1rem; background: #2563eb; color: #fff; border: none; border-radius: 6px; cursor: pointer; }
        #qfa-btn-login:hover { background: #1d4ed8; }
        #qfa-wrapper { margin: 24px auto 0; display: inline-block; position: relative; }
    </style>
</head>
<body>
<div class="page">
    <h1>Voici la home page de mon site PHP</h1>
    <p>Connectez-vous pour accéder à votre espace privé.</p>
    <button id="qfa-btn-login" onclick="qfaStart()">Login QfA</button>
    <div id="qfa-wrapper">
        <div id="qfa-container"></div>
    </div>
</div>

<script src="res/qfa-score.js"></script>
<script src="res/qfa-mrg.js"></script>
<script src="res/qfa-min.js"></script>
<script>
var qfa = QfaCreate();
qfa.init('qfa-container', {
    configUrl : 'res/_QfA.json',
    mode      : 'run',
    Key_Us    : '<?php require_once __DIR__ . '/api/qovi_key.php'; echo QOVI_KEY_LOGIN_US; ?>',
    Rea_s     : '<?php echo addslashes(QFA_REA); ?>',
    onReady   : function() {
        // Composant prêt
    },
    onMessage : function(data) {
        if (data.action === 'ch1_run') { qfaCh1(data); }
        if (data.action === 'go_run')        { qfaGo(data);  }
    }
});

function qfaStart() {
    qfa.start({});
    qfa.drw({ g:{}, a:{ Edr:{ s:'', e:true } }, Tip:null });
}

function qfaCh1(data) {
    fetch('api/ch1.php', {
        method  : 'POST',
        headers : { 'Content-Type': 'application/json' },
        body    : JSON.stringify({ edr: data.Edr.s, rea: data.Rea.s })
    })
    .then(function(r) { return r.json(); })
    .then(function(d) {
        if (d.ok) { qfa.drw(d.data); }
        else {
            if (d.data) { qfa.drw(d.data); }   // message à l'usager (clé absente ou refusée)
            console.error('[QfA CH1]', d.error);
        }
    })
    .catch(function(e) { console.error('[QfA CH1]', e); });
}

function qfaGo(data) {
    console.log('[QfA Go] g envoyé:', JSON.stringify(data.g));
    fetch('api/go.php', {
        method  : 'POST',
        headers : { 'Content-Type': 'application/json' },
        body    : JSON.stringify({ g: data.g })
    })
    .then(function(r) { return r.json(); })
    .then(function(d) {
        if (d.ok) { window.location.href = d.url; }
        else { console.error('[QfA Go]', d.error); }
    })
    .catch(function(e) { console.error('[QfA Go]', e); });
}
</script>
</body>
</html>
