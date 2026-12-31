export const languages = [
  "English",
  "اردو",
  "العربية",
  "Español",
  "Français",
  "Deutsch",
  "Português",
];
export const codes = ["en", "ur", "ar", "es", "fr", "de", "pt"];
const copy = [
  "Home|ہوم|الرئيسية|Inicio|Accueil|Start|Início",
  "Workspace|ورک اسپیس|مساحة العمل|Espacio de trabajo|Espace de travail|Arbeitsbereich|Área de trabalho",
  "Overview|جائزہ|نظرة عامة|Resumen|Aperçu|Übersicht|Visão geral",
  "Visualizer|ویژولائزر|المخطط|Visualizador|Visualiseur|Visualisierung|Visualizador",
  "Learning lab|تربیتی لیب|مختبر التعلم|Laboratorio|Atelier|Lernlabor|Laboratório",
  "Inventory|فہرست|المخزون|Inventario|Inventaire|Inventar|Inventário",
  "Findings|نتائج|النتائج|Hallazgos|Constats|Befunde|Resultados",
  "Remediation|اصلاح|المعالجة|Corrección|Correction|Maßnahmen|Correção",
  "Reports|رپورٹس|التقارير|Informes|Rapports|Berichte|Relatórios",
  "Projects|پروجیکٹس|المشاريع|Proyectos|Projets|Projekte|Projetos",
  "Documentation|رہنمائی|التوثيق|Documentación|Documentation|Dokumentation|Documentação",
  "Trust center|اعتماد کا مرکز|مركز الثقة|Confianza|Confiance|Vertrauen|Confiança",
  "Settings|ترتیبات|الإعدادات|Ajustes|Paramètres|Einstellungen|Configurações",
  "Local processing|مقامی پروسیسنگ|معالجة محلية|Procesamiento local|Traitement local|Lokale Verarbeitung|Processamento local",
  "Open workspace|ورک اسپیس کھولیں|افتح مساحة العمل|Abrir espacio|Ouvrir mon espace|Arbeitsbereich öffnen|Abrir área",
  "Explore demo|ڈیمو دیکھیں|استكشف العرض|Ver demo|Voir la démo|Demo ansehen|Ver demonstração",
  "Import file|فائل درآمد کریں|استيراد ملف|Importar archivo|Importer|Datei importieren|Importar arquivo",
  "Search|تلاش|بحث|Buscar|Chercher|Suchen|Buscar",
  "Close|بند کریں|إغلاق|Cerrar|Fermer|Schließen|Fechar",
  "Save snapshot|محفوظ کریں|حفظ لقطة|Guardar copia|Enregistrer|Stand speichern|Salvar cópia",
  "Clear session|سیشن ختم کریں|مسح الجلسة|Borrar sesión|Effacer la session|Sitzung löschen|Limpar sessão",
  "Language|زبان|اللغة|Idioma|Langue|Sprache|Idioma",
  "Appearance|ظاہری شکل|المظهر|Apariencia|Apparence|Darstellung|Aparência",
  "Learn how defensive controls change a simulated path. Review your own inventory privately in the browser.|فرضی راستوں پر حفاظتی اقدامات کے اثرات سیکھیں۔ اپنے براؤزر میں نجی طور پر فہرست کا جائزہ لیں۔|تعرّف على أثر الضوابط الدفاعية في مسار افتراضي وراجع بياناتك محليًا في المتصفح.|Explora los controles en rutas simuladas y revisa tu inventario en privado desde el navegador.|Testez les contrôles sur un parcours simulé et examinez votre inventaire en privé dans le navigateur.|Erproben Sie Schutzmaßnahmen an simulierten Pfaden und prüfen Sie Ihr Inventar lokal im Browser.|Explore controles em caminhos simulados e revise seu inventário com privacidade no navegador.",
  "Cancel|منسوخ|إلغاء|Cancelar|Annuler|Abbrechen|Cancelar",
  "All|سب|الكل|Todos|Tout|Alle|Todos",
  "Reset|دوبارہ|إعادة ضبط|Restablecer|Réinitialiser|Zurücksetzen|Redefinir",
  "Status|حالت|الحالة|Estado|État|Status|Estado",
  "Owner|ذمہ دار|المسؤول|Responsable|Responsable|Zuständig|Responsável",
  "Notes|نوٹس|ملاحظات|Notas|Notes|Notizen|Notas",
].map((row) => row.split("|"));
export type T = (s: string) => string;
export const translator =
  (lang: number): T =>
  (s) =>
    copy.find((row) => row[0] === s)?.[lang] || s;
