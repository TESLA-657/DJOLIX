# Architecture du projet JEEF

## Site vitrine

1. `index.html` contient la structure de la page et du catalogue.
2. `static/css/style.css` définit le design responsive.
3. `js/script.js` charge les données JSON, affiche les produits, gère la recherche, les catégories, les fiches et le panier.
4. Le site reste statique et doit fonctionner sur GitHub Pages, y compris dans un sous-chemin de dépôt.

## Gestion du contenu

Le propriétaire gère exclusivement les produits, catégories et images dans Pages CMS. Aucun formulaire d'administration n'est intégré au site public.

- `content/products/` contient un fichier JSON par produit.
- `content/categories/` contient un fichier JSON par catégorie.
- `uploads/products/` contient les images envoyées depuis Pages CMS.
- `static/images/logo/log.png` contient le logo de la boutique, affiché dans l'en-tête et le pied de page.
- `.pages.yml` expose uniquement ces collections et cette bibliothèque d'images.
- `scripts/build-catalog.mjs` valide les entrées et génère `data/products.json` et `data/categories.json`, lus par le site.
- `.github/workflows/pages.yml` exécute la génération puis publie le site sur GitHub Pages après les changements sur `main`.

Les fichiers JSON de `data/` sont des sorties générées : ils ne sont pas modifiés dans Pages CMS. Les identifiants sont des UUID. Chaque prix est un nombre entier en GNF, chaque produit référence une catégorie et possède un état de disponibilité.

## Catalogue et commandes

Le catalogue comprend la présentation de la boutique, les catégories, une recherche par nom/catégorie/description, les produits disponibles, une fiche produit avec des articles similaires, et le panier. Le client peut modifier les quantités et préparer une commande WhatsApp contenant uniquement le nom, le prix unitaire, la quantité et le total de chaque produit, ainsi que le total général.

Le numéro WhatsApp du vendeur doit être configuré dans `js/script.js`. L'envoi automatique d'e-mails nécessite un service externe ou un backend ; il n'est pas fourni par ce site statique.
on doit aussi s'assurer de laisser une place en gaut qui sera la place du logo que je t'enverai comme fichier image, et que ce logo soit bien réprésenté dans le haut du site
