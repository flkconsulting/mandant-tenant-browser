# Zoom je Tab (T-4)

Freigabe: Frank, 23.12.2026: „ja, Variant A, Zoom je Tab umsetzen“.

**Ziel:** Jeder Tab hat eine eigene Zoomstufe, auch wenn mehrere Tabs dieselbe Website zeigen.

**Ansätze**
- A (gewählt): je Tab, Electron-Zoommodus `isolated`; Stufe steht am Tab im gespeicherten Zustand.
- B: je Anwender und Website (Chromium-Standard). Verworfen: zwei Tabs derselben Website lassen sich nicht verschieden zoomen.

**Verhalten**
- Stufen in Prozent: 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300.
- Bedienung: Cmd/Strg mit +, − und 0; unter Windows auch Strg+Mausrad (am Mac meldet Chromium das Ereignis nicht). Die Tasten wirken auch, wenn die Oberfläche den Fokus hat; die Oberfläche selbst zoomt nie.
- Die Werkzeugleiste zeigt die Prozentzahl, sobald sie nicht 100 % ist; Klick setzt zurück.
- Die Stufe überlebt Seitenwechsel, Tab-Schlaf, Ruhen und Neustart. „Tab duplizieren“ übernimmt sie, ein neuer Tab beginnt mit 100 %.
- Wegwerf-Tabs zoomen ebenso, ihre Stufe wird nie gespeichert.
- Pop-ups beginnen mit 100 % und zoomen für sich; nichts wird gespeichert.
- Ungültige gespeicherte Werte gelten als 100 %.

**Trennung:** unverändert; der Zoom teilt keine Daten zwischen Partitionen.
