/*! SPDX-License-Identifier: MPL-2.0 | Copyright (c) 2026 Marc Gandar | Qovi est une marque de Marc Gandar */
﻿/*!
 * qfa-vjs.js — Outil interne d'édition de _QfA.json (page PubQfA)
 * ═══════════════════════════════════════════════════════════════════════
 * Ce fichier n'est PAS destiné aux clients du produit QfA — il sert
 * uniquement l'éditeur visuel interne (page WebDev PubQfA) qui permet de
 * configurer un fichier _QfA.json : textes (Msg), aides admin (Hlp),
 * styles, dimensions du composant, logos/icônes SVG, etc.
 *
 * Dépendances : qfa-min.js, qfa-score.js, qfa-mrg.js (chargées en cascade
 * par _QfA_Edt_Boot).
 *
 * ── Deux instances, deux natures bien différentes ────────────────────────
 *
 *   QfA_Edt (window.qfaEdt)
 *     Champ WebDev RÉEL, présent dans le design de la page PubQfA. Vit en
 *     permanence pendant toute la session d'édition — sert de
 *     prévisualisation live des changements.
 *
 *   "QfA_Run popup" (window.qfaRun)
 *     N'EXISTE PAS comme champ WebDev. C'est un <div> + une instance
 *     QfaCreate() entièrement créés en JS à la volée par _QfA_Edt_Run(),
 *     quand l'utilisateur clique sur "Tester" — et détruits par
 *     _QfA_Edt_RunClose() à la fermeture. Aucune existence avant le clic,
 *     aucune trace après la fermeture.
 *
 *   Cette asymétrie explique pourquoi le code autour de qfaRun manipule
 *   du DOM créé dynamiquement (overlay, container, z-index du bouton de
 *   fermeture A33), alors que qfaEdt s'appuie sur des champs WebDev fixes.
 *
 * ── Qui appelle quoi ──────────────────────────────────────────────────────
 *
 *   Auto-démarrage (aucun appel manuel requis)
 *     _QfA_Edt_Boot() se lance seul au chargement de la page.
 *
 *   Déclenché par un clic utilisateur (onclick/onchange dans le HTML)
 *     _QfA_Edt_Run / _QfA_Edt_RunClose (ouvrir/fermer le test),
 *     QfA_EdtMsgSelect, QfA_EdtMsgEdit, QfA_EdtCssEdit, QfA_EdtFontSelect,
 *     QfA_ShowHlpInline.
 *
 *   Appelé par le serveur WL (callback)
 *     QfA_DrwNav_impl — point d'entrée unique invoqué par la procédure
 *     WL QfA_DrwNav à chaque réponse serveur. Jamais appelé manuellement.
 *
 *   Strictement interne (préfixe _, jamais appelé de l'extérieur)
 *     _drwTxt, _drwSty, _drwLng, _drwCmp, _drwEct, _drwSvgCaption,
 *     _positionEdt, _bindEdtEvents, _QfA_Edt_ToggleRunButtons...
 *
 * ── Pont avec le serveur WebDev (modèle M_QfA_VJS) ───────────────────────
 *   Les actions de l'éditeur remontent via le bouton caché C3.
 *   Les réponses serveur (JSON {Cmp, QfA} ou payload brut de dessin)
 *   arrivent via QfA_DrwNav_impl.
 *
 *   NB — QfA_DrwNav (procédure WL Nav, définie dans le modèle M_QfA_VJS)
 *   est PARTAGÉE entre PubTop (run) et PubQfA (edt). Elle distingue les
 *   deux cas : si le payload contient Cmp (enveloppe d'édition), elle
 *   délègue à QfA_DrwNav_impl (ce fichier) ; sinon (payload brut de
 *   dessin, cycle d'auth réel), elle appelle directement inst.drw().
 *
 * ── Boutons Tst_xi (A4) / Esc_xi (A33) ───────────────────────────────────
 *   Tst_xi : visible par défaut, lance le test (_QfA_Edt_Run)
 *   Esc_xi : invisible par défaut, ferme le test (_QfA_Edt_RunClose)
 *   Leur visibilité bascule en miroir via _QfA_Edt_ToggleRunButtons,
 *   appelée au chargement (état initial) et à l'ouverture/fermeture du test.
 */
console.log('[qfa-vjs] version 2.13 après utf8');

// ── QfA_DrwNav_impl — point d'entrée unique des réponses serveur (édition) ─
// Reçoit soit un payload brut de dessin (cycle d'auth réel : g/a/Tip),
// soit l'enveloppe {Cmp, QfA} (actions de l'éditeur). Met en file
// d'attente tant que l'instance active n'est pas prête (_qfaEdtReady).
function QfA_DrwNav_impl(d_sj) {
    var d_j = (typeof d_sj === 'string') ? JSON.parse(d_sj) : d_sj;
	console.log('[QfA_DrwNav_impl] keys:', Object.keys(d_j).join(','));
	console.log('[QfA_DrwNav_impl] Msg?', d_j.Msg !== undefined, 'version?', d_j.version !== undefined);

    if (!window._qfaEdtReady) {
        window._qfaEdtPending = d_j;
        return;
    }

    var inst = window.qfaRun || window.qfaEdt;

    // Payload brut de dessin (ch1_run/ch1_edt → go_run/go_edt) — pas d'enveloppe {Cmp, QfA}
    var isRawDraw = d_j.Cmp === undefined && (d_j.a !== undefined || d_j.Tip !== undefined || d_j.g !== undefined);
    if (isRawDraw) {
        if (inst) { inst.drw(d_j); }
        return;
    }

    if (d_j) {
        window.QFA_CONFIG = d_j;

        if (inst) { inst.setConfig(d_j); }

        _drwTxt(d_j);
        _drwSty(d_j);
        _drwLng(d_j);
        _drwCmp(d_j);
        _drwSvgCaption(d_j);

        // Aperçu de l'icône SVG en cours d'édition dans A15
        if (d_j.editor && d_j.editor.Svg) {
            var svgI  = d_j.editor.Svg.i;
            var idx   = d_j.index.indexOf(svgI);
            if (idx >= 0) {
                var svgTxt = d_j.Msg[0][idx];
                var a15 = document.getElementById('A15');
                if (a15 && svgTxt) {
                    var dataSrc = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgTxt)));
                    a15.innerHTML = '<img width="48px" height="48px" src="' + dataSrc + '">';
                }
            }
        }
    }

    if (inst && d_j.Cmp) {
        inst.drw(d_j.Cmp);
    }

    _positionEdt();
}

// ── _drwTxt — Construit le tableau des messages (A11) ─────────────────────
// Filtre par flux (Flw) et forme (Lay), tronque à 2 lignes, attache le
// survol vers QfA_ShowHlpInline pour l'aide contextuelle (A32).
function _drwTxt(QfA_j) {
    var el = document.getElementById('A11');
    if (!el) return;

    var Spk_i   = (QfA_j.editor && QfA_j.editor.Spk) ? QfA_j.editor.Spk.i : 2;
    var Flw_i   = (QfA_j.editor && QfA_j.editor.Flw) ? QfA_j.editor.Flw.i : 1;
    var Msg_sel = (QfA_j.editor && QfA_j.editor.Msg) ? QfA_j.editor.Msg.i : 0;
    var Ind_ti  = QfA_j.index || [];
    var Lay_j   = QfA_j.Lay   || QfA_j.shp || [];
    var Flw_j   = QfA_j.flw   || [];
    var Msgs    = QfA_j.Msg   || QfA_j.messages || [];
    var Msg_tj  = Msgs[Spk_i - 1] || [];
    var Hlps    = QfA_j.Hlp   || [];
    var Hlp_tj  = Hlps[Spk_i - 1] || [];

    var html = '<table style="width:100%;border-collapse:collapse;font-size:0.8rem;cursor:pointer;">';
    html += '<thead><tr style="background:#e8e8f0;"><th style="padding:3px 5px;text-align:left;width:40px;">No</th>';
    html += '<th style="padding:3px 5px;text-align:left;width:20px;">Lay</th>';
    html += '<th style="padding:3px 5px;text-align:left;">Texte</th></tr></thead><tbody>';

    for (var i = 1; i < Ind_ti.length; i++) {
        var Lay_s = (Lay_j[i] !== undefined) ? String(Lay_j[i]) : '0';
        var Cmp_i = parseInt(Lay_s.charAt(0), 10) || 0;
        if (Cmp_i === 0) continue;
        if (Flw_j[i] !== undefined && Flw_j[i] !== Flw_i) continue;

        var Msg_i = Ind_ti[i];
        var Msg_s = (Msg_tj[i] !== undefined) ? String(Msg_tj[i]) : '';
        Msg_s = Msg_s.replace(/<[^>]+>/g, '').replace(/\r\n|\r|\n/g, '\n');

        var lines = Msg_s.split('\n'), collected = [];
        for (var k = 0; k < lines.length && collected.length < 2; k++) {
            var l = lines[k].replace(/^[a-z][0-9]*_/, '').trim();
            if (l.length > 0) collected.push(l);
        }
        var dispS = collected.join('<br>');

        var Hlp_s = (Hlp_tj[i] !== undefined) ? String(Hlp_tj[i]).replace(/"/g, '&quot;') : '';
        var sel_s = (Msg_i === Msg_sel) ? 'background:#d0e8ff;' : '';

        html += '<tr data-hlp="' + encodeURIComponent(Hlp_s) + '" style="border-bottom:1px solid #eee;' + sel_s + '" '
             +  'onclick="QfA_EdtMsgSelect(' + Msg_i + ')" '
             +  'onmouseover="this.style.background=\'#f0f8ff\';QfA_ShowHlpInline(this)" '
             +  'onmouseout="this.style.background=\'' + (Msg_i === Msg_sel ? '#d0e8ff' : '') + '\'">'
             +  '<td style="padding:2px 5px;">' + Msg_i + '</td>'
             +  '<td style="padding:2px 5px;">' + Cmp_i + '</td>'
             +  '<td style="padding:2px 5px;line-height:1.2em;max-height:2.4em;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">' + dispS + '</td>'
             +  '</tr>';
    }
    html += '</tbody></table>';

    // Wrapper div — c'est lui qui reçoit le scroll, un <td> ignore max-height
    el.innerHTML = '<div id="qfa_msg_wrap" style="display:block;overflow-y:auto;">' + html + '</div>';

    _drwEct(QfA_j);
    _capMsgHeight();
}

// ── _capMsgHeight — Plafonne la hauteur du tableau Msg au bas de Cmp ──────
// Le tableau garde sa hauteur naturelle (avec ascenseur) tant qu'il ne
// dépasse pas le bord inférieur du composant édité.
function _capMsgHeight() {
    var wrap = document.getElementById('qfa_msg_wrap');
    var cmp  = document.getElementById('qfa-container');
    if (!wrap || !cmp) return;

    requestAnimationFrame(function() {
        var wrapRect = wrap.getBoundingClientRect();
        var cmpRect  = cmp.getBoundingClientRect();
        var maxH = cmpRect.bottom - wrapRect.top;
        if (maxH > 0) { wrap.style.maxHeight = maxH + 'px'; }
    });
}

// ── _drwEct — Remplit la zone d'édition du message sélectionné (A99) ─────
function _drwEct(QfA_j) {
    var el = document.getElementById('qfa_msg_edit');
    if (!el) {
        el = document.querySelector('textarea[name="A99"]');
        if (!el) return;
    }

    var Spk_i   = (QfA_j.editor && QfA_j.editor.Spk) ? QfA_j.editor.Spk.i : 2;
    var Msg_sel = (QfA_j.editor && QfA_j.editor.Msg) ? QfA_j.editor.Msg.i : 0;
    var Ind_ti  = QfA_j.index || [];
    var Msgs    = QfA_j.Msg   || QfA_j.messages || [];
    var Msg_tj  = Msgs[Spk_i - 1] || [];

    var Pos_i = -1;
    for (var i = 0; i < Ind_ti.length; i++) {
        if (Ind_ti[i] === Msg_sel) { Pos_i = i; break; }
    }

    var txt_s = (Pos_i >= 0 && Msg_tj[Pos_i] !== undefined) ? String(Msg_tj[Pos_i]) : '';
    el.value = txt_s;
}

// ── _drwSty — Construit le panneau de styles (cible/font/couleur/h[]) ────
function _drwSty(QfA_j) {
    var el = document.getElementById('A10');
    if (!el) return;
    var sty_j = QfA_j.style;
    if (!sty_j || !sty_j.g) return;
    var g     = sty_j.g;
    var h     = sty_j.h || [];
    var dev_i = (QfA_j.editor && QfA_j.editor.Dev) ? QfA_j.editor.Dev.i : 2;
    var fonts = [
        'Arial', 'Georgia', 'Verdana', 'Trebuchet MS', 'Questrial',
        'Dancing Script', 'Pacifico', 'Great Vibes', 'Satisfy', 'Lobster',
        'Cinzel Decorative', 'UnifrakturMaguntia'
    ];

    var top_html = '<table style="width:100%;border-collapse:collapse;font-size:0.8rem;"><tbody>'
        + '<tr style="border-bottom:1px solid #eee;">'
        + '<td style="padding:2px 5px;color:#666;">Cible</td>'
        + '<td style="padding:2px 5px;">'
        + '<select style="width:100%;font-size:0.8rem;border:none;border-bottom:1px solid #ccc;" '
        + 'onchange="QfA_EdtCssEdit(\'dev_i\', this.value)">'
        + '<option value="1"' + (dev_i===1?' selected':'') + '>Mobile</option>'
        + '<option value="2"' + (dev_i===2?' selected':'') + '>AWP</option>'
        + '<option value="3"' + (dev_i===3?' selected':'') + '>Win</option>'
        + '</select></td></tr>'
        + '<tr style="border-bottom:1px solid #eee;">'
        + '<td style="padding:2px 5px;color:#666;">Font</td>'
        + '<td style="padding:2px 5px;">'
        + '<select style="width:100%;font-size:0.8rem;border:none;border-bottom:1px solid #ccc;" '
        + 'onchange="QfA_EdtFontSelect(this.value)">';
    fonts.forEach(function(f) {
        top_html += '<option value="' + f + '"' + (g.font_family === f ? ' selected' : '') + '>' + f + '</option>';
    });
    top_html += '</select></td></tr>'
        + '<tr style="border-bottom:1px solid #eee;">'
        + '<td style="padding:2px 5px;color:#666;">Color</td>'
        + '<td style="padding:2px 5px;">'
        + '<input type="text" value="' + (g.color||'') + '" '
        + 'style="width:100%;border:none;border-bottom:1px solid #ccc;font-size:0.8rem;" '
        + 'onchange="QfA_EdtCssEdit(\'g_color\', this.value)">'
        + '</td></tr>'
        + '</tbody></table>';

    var header_html = '<table style="width:100%;border-collapse:collapse;font-size:0.8rem;">'
        + '<thead><tr style="background:#e8e8f0;color:#000;font-weight:bold;">'
        + '<th style="padding:2px 5px;text-align:left;width:30%;">Style</th>'
        + '<th style="padding:2px 5px;text-align:center;width:23%;">H</th>'
        + '<th style="padding:2px 5px;text-align:center;width:23%;">Line</th>'
        + '<th style="padding:2px 5px;text-align:center;width:24%;">Pad</th>'
        + '</tr></thead></table>';

    var body_html = '<table style="width:100%;border-collapse:collapse;font-size:0.8rem;"><tbody>';
    for (var i = 0; i < h.length; i++) {
        var row = h[i];
        body_html += '<tr style="border-bottom:1px solid #eee;">'
            + '<td style="padding:2px 5px;color:#666;">' + row.name + '</td>'
            + '<td style="padding:1px 3px;">'
            + '<input type="text" value="' + (row.size||0) + '" maxlength="3" '
            + 'style="width:100%;border:none;border-bottom:1px solid #ccc;font-size:0.8rem;text-align:center;" '
            + 'onchange="QfA_EdtCssEdit(\'h_' + i + '_size\', this.value)">'
            + '</td>'
            + '<td style="padding:1px 3px;">'
            + '<input type="text" value="' + (row.line_height||'') + '" maxlength="4" '
            + 'style="width:100%;border:none;border-bottom:1px solid #ccc;font-size:0.8rem;text-align:center;" '
            + 'onchange="QfA_EdtCssEdit(\'h_' + i + '_line\', this.value)">'
            + '</td>'
            + '<td style="padding:1px 3px;">'
            + '<input type="text" value="' + (row.margin||0) + '" maxlength="3" '
            + 'style="width:100%;border:none;border-bottom:1px solid #ccc;font-size:0.8rem;text-align:center;" '
            + 'onchange="QfA_EdtCssEdit(\'h_' + i + '_pad\', this.value)">'
            + '</td></tr>';
    }
    body_html += '</tbody></table>';

    el.innerHTML = top_html
        + header_html
        + '<div style="overflow-y:auto;max-height:160px;">'
        + body_html
        + '</div>';
}

// ── _drwLng — Met en évidence le sélecteur de la langue active ────────────
function _drwLng(QfA_j) {
    var Spk_i = (QfA_j.editor && QfA_j.editor.Spk) ? QfA_j.editor.Spk.i : 2;
    var map = { 'tzA100': 1, 'tzA101': 2, 'tzA45': 3, 'tzA46': 4 };
    for (var id in map) {
        var el = document.getElementById(id);
        if (el) {
            el.style.fontWeight     = (map[id] === Spk_i) ? 'bold'      : 'normal';
            el.style.textDecoration = (map[id] === Spk_i) ? 'underline' : 'none';
        }
    }
}

// ── _drwCmp — Synchronise les champs W/H (A5/A6) avec le JSON courant ────
function _drwCmp(QfA_j) {
    var wb = (QfA_j.style && QfA_j.style.g) ? QfA_j.style.g.wb : null;
    if (!wb) return;
    var elW = document.getElementById('A5');
    var elH = document.getElementById('A6');
    if (elW) { elW.value = wb[2] || 320; elW.setAttribute('value', wb[2] || 320); }
    if (elH) { elH.value = wb[3] || 480; elH.setAttribute('value', wb[3] || 480); }
}

// ── Callbacks utilisateur — appelées directement depuis le HTML généré ───

// Sélectionne un message dans le tableau A11 (remonte via C3)
function QfA_EdtMsgSelect(Msg_i) {
    var btn = document.getElementById('C3');
    if (!btn) return;
    btn.innerText = JSON.stringify({ 'action': 'msg_select', 'i': Msg_i });
    btn.click();
}

// Sauve le texte édité dans A99 pour le message courant (remonte via C3)
function QfA_EdtMsgEdit(text_s) {
    var btn = document.getElementById('C3');
    if (!btn) return;
    btn.innerText = JSON.stringify({ 'action': 'msg_edit', 'text': text_s });
    btn.click();
}

// Sauve une modification de style/clé (remonte via C3)
function QfA_EdtCssEdit(key_s, val_s) {
    var btn = document.getElementById('C3');
    if (!btn) return;
    btn.innerText = JSON.stringify({ 'action': 'css_edit', 'key': key_s, 'val': val_s });
    btn.click();
}

// Charge dynamiquement une police Google Fonts puis sauve le choix
function QfA_EdtFontSelect(font_s) {
    var id = 'gfont_' + font_s.replace(/ /g, '_');
    if (!document.getElementById(id)) {
        var link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family='
            + encodeURIComponent(font_s) + '&display=swap';
        document.head.appendChild(link);
    }
    QfA_EdtCssEdit('g_font_family', font_s);
}

// Affiche l'aide (Hlp, converti Score→HTML) du message survolé dans A32
function QfA_ShowHlpInline(rowEl) {
    var raw_s = decodeURIComponent(rowEl.getAttribute('data-hlp') || '');
    var capEl = document.getElementById('A32');
    if (!capEl || !raw_s) return;
    var Spk_i = (window.QFA_CONFIG && window.QFA_CONFIG.editor && window.QFA_CONFIG.editor.Spk) ? window.QFA_CONFIG.editor.Spk.i : 2;
    var spk2s_s = (typeof QfaScore !== 'undefined' && QfaScore.spk2s) ? QfaScore.spk2s(Spk_i) : 'fr';
    capEl.innerHTML = (typeof QfaScore !== 'undefined') ? QfaScore.convScoreToHtml(raw_s, QfaScore.TARGET_AWP, spk2s_s) : raw_s;
}

// ── _bindEdtEvents — Branche W/H (A5/A6) et le raccourci Ctrl+Enter ──────
// Enter ou perte de focus sur W/H envoie wh_change ; Ctrl+Enter sauve
// directement le texte en cours d'édition dans A99.
function _bindEdtEvents() {
    var elW = document.getElementById('A5');
    var elH = document.getElementById('A6');

    document.addEventListener('keydown', function(e) {
        if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.keyCode === 13)) {
            var el = document.querySelector('textarea[name="A99"]');
            if (el) { QfA_EdtMsgEdit(el.value); }
        }
    });

    function _applyWH() {
        var w = parseInt(elW.value) || 320;
        var h = parseInt(elH.value) || 480;
        if (w < 128) w = 128; if (w > 512) w = 512;
        if (h < 256) h = 256; if (h > 1024) h = 1024;
        var btn = document.getElementById('C3');
        if (btn) {
            btn.innerText = JSON.stringify({ action: 'wh_change', w: w, h: h });
            btn.click();
        }
    }

    function _onKey(e) {
        if (e.key === 'Enter' || e.keyCode === 13) {
            e.preventDefault();
            e.stopPropagation();
            _applyWH();
        }
    }

    if (elW) { elW.addEventListener('change', _applyWH); elW.addEventListener('keydown', _onKey); }
    if (elH) { elH.addEventListener('change', _applyWH); elH.addEventListener('keydown', _onKey); }
}

// ── _QfA_Edt_Boot — Démarrage auto de l'éditeur (cascade des scripts) ────
// Charge qfa-score.js → qfa-mrg.js → qfa-min.js puis crée window.qfaEdt.
function _QfA_Edt_Boot () {
    if (window.qfaEdt || window._qfaEdtBooting) { return; }
    window._qfaEdtBooting = true;
    var base = window.QFA_BASE || '../_QfA';
    var ldJs = window._ldJs || function(src, cb) {
        var s = document.createElement('script');
        s.src = src + '?v=' + new Date().getTime();
        s.onload = cb;
        document.head.appendChild(s);
    };
    ldJs(base + '/qfa-score.js', function() {
        ldJs(base + '/qfa-mrg.js', function() {
            ldJs(base + '/qfa-min.js', function() {
                window.qfaEdt = QfaCreate();
                window.qfaEdt.init('qfa-container', {
                    mode      : 'edt',
                    bridge    : 'C3',
                    configUrl : base + '/_QfA.json',
                    Key_Us    : window.QFA_KEY || 'COLLEZ_VOTRE_CLE_256BIT_ICI',
                    onMessage : function(data) {
                        var btn = document.getElementById('C3');
                        if (!btn) return;
                        if (data.action === 'qrc_click') {
                            btn.innerText = JSON.stringify({ action: 'qfa_Qrc', i: 219 });
                        } else {
                            btn.innerText = JSON.stringify(data);
                        }
                        btn.click();
                    },
                    onReady: function() {
                        window._qfaEdtReady = true;
                        if (window._qfaEdtPending) {
                            if (typeof QfA_DrwNav_impl === 'function') {
                                QfA_DrwNav_impl(window._qfaEdtPending);
                            }
                            window._qfaEdtPending = null;
                        }
                        if (window.QFA_CONFIG) { window.qfaEdt.setConfig(window.QFA_CONFIG) }
                        _bindEdtEvents();
                    }
                });
            });
        });
    });
}

window.addEventListener('load', function() {
    _QfA_Edt_ToggleRunButtons(false);   // état initial : Esc caché, Tst visible
    if (window.QFA_BASE) {
        _QfA_Edt_Boot();
    } else {
        var t = setInterval(function() {
            if (window.QFA_BASE) {
                clearInterval(t);
                _QfA_Edt_Boot();
            }
        }, 50);
    }
});

// ── _drwSvgCaption — Légende (Hlp, Score→HTML) du SVG en cours d'édition ──
function _drwSvgCaption(QfA_j) {
    var capEl = document.getElementById('A14');
    if (!capEl) return;
    var Spk_i  = (QfA_j.editor && QfA_j.editor.Spk) ? QfA_j.editor.Spk.i : 2;
    var Svg_i  = (QfA_j.editor && QfA_j.editor.Svg) ? QfA_j.editor.Svg.i : 219;
    var Ind_ti = QfA_j.index || [];
    var Hlps   = QfA_j.Hlp   || [];
    var Hlp_tj = Hlps[Spk_i - 1] || [];

    var pos_i = -1;
    for (var i = 0; i < Ind_ti.length; i++) { if (Ind_ti[i] === Svg_i) { pos_i = i; break; } }
    var Hlp_s = (pos_i >= 0 && Hlp_tj[pos_i] !== undefined) ? Hlp_tj[pos_i] : '';
    if (Hlp_s && typeof QfaScore !== 'undefined') {
        var spk2s_s = QfaScore.spk2s ? QfaScore.spk2s(Spk_i) : 'fr';
        capEl.innerHTML = QfaScore.convScoreToHtml(Hlp_s, QfaScore.TARGET_AWP, spk2s_s);
    }
}

// ── _positionEdt — Positionne A99 sous Cmp et débloque le clic sur le QR ──
// A99 est repositionné en absolute selon la géométrie réelle de Cmp
// (mesurée après layout). Le conteneur racine WebDev dwwA99, resté en
// flow naturel, est neutralisé en pointer-events pour ne plus intercepter
// les clics destinés au QR du composant.
function _positionEdt() {
    var a99 = document.querySelector('textarea[name="A99"]');
    var cmp = document.getElementById('qfa-container');
    if (!a99 || !cmp) return;

    requestAnimationFrame(function() {
        var cmpRect    = cmp.getBoundingClientRect();
        var parent     = a99.offsetParent;
        var parentRect = parent ? parent.getBoundingClientRect() : { top: 0, left: 0 };

        a99.style.position = 'absolute';
        a99.style.left  = (cmpRect.left - parentRect.left) + 'px';
        a99.style.top   = (cmpRect.bottom - parentRect.top + 8) + 'px';
        a99.style.width = cmpRect.width + 'px';

        var dwwA99 = document.getElementById('dwwA99');
        if (dwwA99) { dwwA99.style.pointerEvents = 'none'; }

        a99.style.pointerEvents = 'auto';
    });
}

// ── _QfA_Edt_ToggleRunButtons — Bascule Tst_xi (A4) / Esc_xi (A33) ────────
function _QfA_Edt_ToggleRunButtons(isRunOpen_b) {
    var escEl = document.getElementById('A33');   // Esc_xi
    var tstEl = document.getElementById('A4');    // Tst_xi
    if (escEl) { escEl.style.display = isRunOpen_b ? 'block' : 'none'; }
    if (tstEl) { tstEl.style.display = isRunOpen_b ? 'none'  : 'block'; }
}

// ── _QfA_Edt_Run — Ouvre la popup de test avec une instance qfaRun ───────
// Crée dynamiquement l'overlay + une nouvelle instance QfaCreate() en
// mode 'run'. Démarre l'auth automatiquement si un cookie Edr existe déjà
// (voir start() dans qfa-min.js), sinon affiche le formulaire de saisie.
function _QfA_Edt_Run() {
    if (window.qfaRun) { return; }
    _QfA_Edt_ToggleRunButtons(true);

    var closeBtn = document.getElementById('A33');
    if (closeBtn) {
        closeBtn.style.position = 'relative';
        closeBtn.style.zIndex = '99999';
    }

    var overlay = document.createElement('div');
    overlay.id = 'qfa-run-overlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;'
        + 'background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:flex-end;'
        + 'padding-right:80px;box-sizing:border-box;';

    var modalDiv = document.createElement('div');
    modalDiv.id = 'qfa-run-container';
    modalDiv.style.cssText = 'position:relative;';
    overlay.appendChild(modalDiv);
    document.body.appendChild(overlay);

    window.qfaRun = QfaCreate();
    window.qfaRun.init('qfa-run-container', {
        mode      : 'run',
        bridge    : 'C3',
        configUrl : (window.QFA_BASE || '../_QfA') + '/_QfA.json',
        Key_Us    : window.QFA_KEY,
        onReady   : function() {
            var hasCookie_b = false;
            try { hasCookie_b = !!(localStorage.getItem('qfa_edr') || ''); } catch(e) {}

            window.qfaRun.start();
            if (!hasCookie_b) {
                window.qfaRun.drw({ g:{}, a:{ Edr:{ s:'', e:true } }, Tip:null });
            }
            var el = window.qfaRun.getEl();
            if (el) { el.style.position = 'relative'; el.style.left = '0'; el.style.top = '0'; }
        },
        onMessage : function(data) {
            if (data.action === 'close') {
                _QfA_Edt_RunClose();
                return;
            }
            var btn = document.getElementById('C3');
            if (btn) { btn.innerText = JSON.stringify(data); btn.click(); }
        }
    });
}

// ── _QfA_Edt_RunClose — Ferme la popup de test et détruit qfaRun ────────
function _QfA_Edt_RunClose() {
    var overlay = document.getElementById('qfa-run-overlay');
    if (overlay) { overlay.remove(); }
    window.qfaRun = null;
    var closeBtn = document.getElementById('A33');
    if (closeBtn) { closeBtn.style.zIndex = ''; closeBtn.style.position = ''; }
    _QfA_Edt_ToggleRunButtons(false);
}