# Fonctionnement du site JEEF

## Parcours du client

1. Le client ouvre l'adresse GitHub Pages et arrive sur le catalogue.
2. Il parcourt les produits, recherche par nom, catégorie ou description, ou filtre par catégorie.
3. La fiche d'un produit présente sa photo, ses caractéristiques, son prix en GNF et des produits similaires.
4. Si le produit est disponible, le client peut l'ajouter au panier ou préparer une commande individuelle par WhatsApp.
5. Dans le panier, il peut changer les quantités, retirer des produits, vider le panier ou préparer une commande complète sur WhatsApp.
6. La commande préparée indique uniquement le nom, le prix unitaire, la quantité et le total de chaque produit, ainsi que le total général.

## Mise à jour du catalogue

1. Le propriétaire se connecte à Pages CMS avec l'adresse e-mail à laquelle il a été invité.
2. Il crée ou modifie les entrées des collections **Produits** et **Catégories**, ou téléverse/remplace une photo.
3. Pages CMS enregistre les changements dans le dépôt GitHub. Les produits référencent les catégories par identifiant stable.
4. Le workflow GitHub Actions lancé sur `main` valide les JSON, les références et les images, puis génère les deux fichiers publics du catalogue.
5. Si la validation réussit, le workflow publie le site sur GitHub Pages. Si elle échoue, la publication s'arrête et le site actuellement en ligne reste inchangé.

Une catégorie utilisée par un produit ne doit pas être supprimée avant d'avoir réaffecté ce produit. Les fichiers JSON générés pour le site ne se modifient pas dans Pages CMS.
