<?php
// SPDX-License-Identifier: MPL-2.0
// Copyright (c) 2026 Marc Gandar
/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  QfA — Fichier de configuration                              ║
 * ║  C'est le SEUL fichier que vous devez éditer !               ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * Étape 1 — Obtenez la clé privée de votre site (la SEULE clé à copier) :
 *   1. Téléchargez l'App Qovi sur votre mobile (iOS ou Android)
 *   2. Créez un compte ch.qovi@votredomaine.com sur qovi.ch
 *   3. Appairez votre mobile avec ce compte
 *   4. Authentifiez-vous sur qovi.ch
 *   5. Copiez votre clé privée 256bit et collez-la ci-dessous
 *
 * Étape 2 — Définissez vos pages privées par email (optionnel)
 *
 * C'est tout !
 */

// ── URL de l'API QfA — ne pas modifier ───────────────────────────────────────
define('QFA_API_URL', 'https://qovi.ch/RST');

// ── Clé privée de votre domaine — À REMPLACER ────────────────────────────────
// Comment obtenir votre clé :
//   1. Téléchargez l'App Qovi sur votre mobile
//   2. Créez un compte ch.qovi@votredomaine.com sur https://qovi.ch
//   3. Appairez votre mobile avec ce compte
//   4. Authentifiez-vous sur qovi.ch
//   5. Copiez votre clé privée 256bit ici
define('QOVI_Prv_Us', 'COLLEZ_VOTRE_CLE_256BIT_ICI');

// ── Raison affichée lors de l'authentification ───────────────────────────────
define('QFA_REA', 'Accès à mon site privé');

// ── Page privée par défaut ───────────────────────────────────────────────────
// Si aucun email ne correspond à la table ci-dessous,
// l'utilisateur sera redirigé vers cette page
define('QFA_REDIRECT_DEFAULT', 'private.php'); // relatif : marche aussi dans un sous-dossier

// ── Table email → page privée (optionnel) ────────────────────────────────────
// Associez chaque email autorisé à sa page privée
// Laissez vide pour rediriger tout le monde vers QFA_REDIRECT_DEFAULT
$QFA_EDR_MAP = [
    // 'utilisateur@votredomaine.com' => 'ma-page-privee.php',
    // 'admin@votredomaine.com'       => 'admin.php',
    // 'vip@votredomaine.com'         => 'vip.php',
];

// ── Durée de session en secondes (défaut : 1 heure) ──────────────────────────
define('QFA_SESSION_TTL', 3600);
