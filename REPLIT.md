# Instructions pour Replit Agent — portfolio JCSS de Jahdiel Kinvi

## Importer le projet
1. Sur https://replit.com, « Create » → « Import from GitHub ».
2. Coller l'adresse du dépôt : **https://github.com/ycoj2309/portfolio-lab**
3. Type de projet : site statique (HTML, CSS, JavaScript, aucune compilation). Commande de lancement : `python -m http.server 8080`, puis ouvrir `/kinvi_kcss_portfolio.html`.
4. Coller le bloc « Prompt pour Replit Agent » ci-dessous dans le chat de l'agent.

Site en ligne actuel : https://ycoj2309.github.io/portfolio-lab/

---

## Prompt pour Replit Agent (à copier tel quel)

Tu travailles sur le portfolio immersif de Jahdiel Kinvi, Data Analyst et coordinateur de projets IA (MSc AI Applied to Business, Eugenia School). Le site s'appelle JCSS (Jahdiel Cognitive Space Station) : un portail, une plongée cinématique, puis une salle 3D (Three.js r128) où 7 projets flottent en hologrammes autour d'un globe.

**Objectif** : perfectionner la refonte pour qu'elle soit premium, fiable et vraiment exploitable par un recruteur, sans perdre l'univers.

**Principe non négociable (mot de Jahdiel)** : « Toutes mes informations doivent être mises en avant sans trop en faire. Mais il faut que ça parle, que ça touche, à travers des animations et des visuels explicatifs. »
- Chaque animation explique quelque chose (un chiffre, une étape, une cause → un effet). Pas d'effet décoratif gratuit.
- Un seul effet fort par écran ; le reste en mouvements doux (100 à 500 ms pour l'interface).
- Toujours une version légère sur téléphone et le respect de `prefers-reduced-motion`.

**Où est quoi**
- `kinvi_kcss_portfolio.html` : tout le site (styles, logique, textes en anglais et en français dans l'objet `I18N`, projets dans `PROJECTS`, détails dans `MODULE_DETAILS`, schémas « 3 étapes » dans `STORIES`).
- `6 Projets/` : images et documents des projets.
- `tests/` : tests automatiques Playwright du parcours complet (ordinateur et téléphone).

**Chantiers, par ordre de priorité**
1. **Fiabilité** : aucune erreur dans la console, aucun état bloqué ; le site doit rester fluide sur un ordinateur modeste et un téléphone (garder le budget de lumières 3D bas : pas de lumière ponctuelle par objet).
2. **Lisibilité recruteur** : en moins de 30 secondes, on doit comprendre qui est Jahdiel, ses 7 projets, sa victoire au hackathon PayFit et comment le contacter (le bouton « Accès rapide » existe déjà, le rendre encore plus évident).
3. **Caisse de compétences premium** : chaque compétence reliée aux projets où elle a servi (cliquer « n8n » allume H Sentinel et Mirakl).
4. **Animations explicatives** : pour chaque projet, une mini-démonstration de ce que fait la solution (ex. un mail qui se transforme en liste de tâches pour Todomaking).
5. **Finitions premium** : typographie, espacements, cohérence des couleurs (cyan = interaction, magenta = sécurité, émeraude = progression, or = récompense), transitions.

**Règles**
- Ne jamais inventer un chiffre, un résultat ou un fait sur Jahdiel : n'utiliser que ce qui est déjà dans le site ou dans `6 Projets/`.
- Ne jamais ajouter de clé d'API, de mot de passe ou de jeton dans le code : le site est public.
- Ne jamais réintroduire le dossier `6 Projets/SAFRAN GMAO/` (document confidentiel).
- Garder les deux langues à jour : toute nouvelle clé `data-i18n` doit exister dans `I18N.en` et `I18N.fr`.
- Chaque changement visible doit garder les tests de `tests/` au vert ; ajouter un test quand on corrige un bug.
- Travailler par petites étapes et montrer le résultat dans l'aperçu après chacune.

**Livrable attendu** : le site amélioré, un court récapitulatif de ce qui a changé et pourquoi, et la liste de ce qui reste à faire.

---

## Après Replit
Toute modification faite dans Replit doit revenir dans GitHub (bouton « Git » de Replit → commit → push), puis repasser les tests avant d'être considérée comme publiée :

```
cd tests
npm install
npx playwright test
```
