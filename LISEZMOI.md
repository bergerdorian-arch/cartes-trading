# Cartes de trading

Cartes de lecture sur le trading, à installer sur téléphone. Les idées sont reformulées à partir des livres cités. Elles servent à apprendre et ne sont pas des conseils d'investissement.

Sur iPhone : ouvrir la page dans Safari, puis Partager, puis « Sur l'écran d'accueil ».

Police Onest sous licence SIL Open Font License (onest-LICENSE.txt).

Cours réels (extraits) : S&P 500 quotidien de vega-datasets, QQQ quotidien et SPY à la minute de QuantConnect Lean, S&P 500 à la minute de mplfinance.

Positions des fonds (écran Terminal) : rapports COT publics de la CFTC, publicreporting.cftc.gov.

Police IBM Plex Sans Condensed (Terminal sur grand écran) sous licence SIL Open Font License (plexc-LICENSE.txt).

Labo de stratégies : le dossier labo/ rejoue des stratégies en cycles enchaînés, environ 20 minutes toutes les 2 heures, sur des cours publics (MetaTrader, HistData.com, Yahoo Finance, archives de Binance, Hyperliquid pour les dernières heures des cryptos), sur les machines de GitHub. Chaque passage lance le suivant grâce au minuteur de l’environnement « pause » (120 minutes, Settings > Environments) ; l’horaire de GitHub, irrégulier, sert de secours. Les résultats sont des simulations, rangées dans la branche labo-donnees. Aucun ordre réel, aucune donnée personnelle. `node labo/essais.mjs` vérifie le moteur. L'ultra-rapide (bougies de 5 et 15 secondes) compte en euros : chaque ordre vise 0,50 à 5 € nets, avec l'écart réel de chaque bougie, plusieurs ordres ouverts ensemble et au plus 30 € de perte par jour ; il compare aussi les moments avec et sans volume. Le classement par stabilité (labo/stable.mjs) sert à l'affichage seulement, jamais à la recherche ni à l'IA. L'agent Croisement (labo/mix.mjs) mélange les stratégies les mieux notées à l'entraînement et compare le mélange à la meilleure seule.

Carnet d'ordres (dossier hft/) : deux fois par jour, au plus 280 minutes, une machine de GitHub écoute le carnet public d'Hyperliquid, puis HftBacktest y rejoue des robots avec délai et frais. Le réglage choisi la veille est jugé une seule fois sur la nouvelle séance, puis celle-ci rejoint l'apprentissage. `python3 hft/essais.py` vérifie le banc.

Chercheur du setup (dossier chercheur/) : toutes les 2 heures, une machine de GitHub essaie pendant 50 minutes des variantes du setup « gros sweep puis retour » sur le Nasdaq à la minute (HistData.com, puis Hyperliquid en direct). Aucune IA, aucun ordre réel. Le choix se fait de janvier 2023 à décembre 2025 ; la suite est affichée mais ne choisit jamais. La même recherche tourne aussi longtemps sur trois faux marchés à pile ou face, pour mesurer la chance pure. `python3 chercheur/essais.py` vérifie le moteur.

Machine learning (labo/apprend.py) : une fois par jour, un modèle LightGBM apprend sur les cours du labo, puis il est jugé sur six périodes successives qu'il n'a pas vues. `python3 labo/apprend_essais.py` vérifie qu'il ne trouve rien dans du hasard. Les deux résultats sont rangés dans la branche apprentissage-donnees (hft.json et ml.json). Aucun compte, aucun ordre réel.

Une IA libre (Qwen3.5-4B, licence Apache 2.0) propose des idées de stratégies. Elle tourne sur la même machine, choisit dans une liste fermée de briques et ne voit jamais la période de contrôle.
