// Bilingual copy for the redesign prototypes.
// Note: We read i18n.language directly instead of invoking the translation helper
// so scripts/check-i18n.mjs does not treat prototype labels as missing app keys.

import { useTranslation } from "react-i18next";

export interface RedesignCopy {
  isPl: boolean;
  appName: string;
  nav: {
    home: string;
    newTask: string;
    search: string;
    tools: string;
    queue: string;
    history: string;
    engines: string;
    recentRuns: string;
    pinnedWorkflows: string;
    settings: string;
    collapse: string;
    expand: string;
    densityComfort: string;
    densityCompact: string;
    active: string;
    ready: string;
    standby: string;
    defaultBadge: string;
    categories: {
      download: string;
      video: string;
      gif: string;
      image: string;
      text: string;
      pdf: string;
      system: string;
      generators: string;
    };
    pages: {
      home: string;
      compressor: string;
      media_convert: string;
      download: string;
      tts: string;
    };
  };
  home: {
    title: string;
    subtitle: string;
    heroKicker: string;
    heroTitle: string;
    heroPlaceholder: string;
    heroSampleLink: string;
    heroDropDemo: string;
    heroBrowse: string;
    heroOpenLink: string;
    heroDetected: string;
    pulseKicker: string;
    pulseLive: string;
    pulseCountLabel: string;
    pulseLow: string;
    pulseHigh: string;
    pulseDays: string;
    quickAccess: string;
    quickTools: {
      compressor: { name: string; desc: string };
      download: { name: string; desc: string };
      media_convert: { name: string; desc: string };
      tts: { name: string; desc: string };
    };
    jobsKicker: string;
    jobsTitle: string;
    jobsViewAll: string;
    savingsKicker: string;
    savingsLabel: string;
    savingsOf: string;
    savingsOnTrack: string;
    activityLabel: string;
    activityFooterLeft: string;
    activityFooterRight: string;
    directoryKicker: string;
    directoryTitle: string;
    toolsSuffix: string;
    dirItems: {
      download: string;
      video: string;
      gif: string;
      image: string;
      text: string;
      pdf: string;
      system: string;
      generators: string;
    };
  };
  compressor: {
    title: string;
    subtitle: string;
    compareKicker: string;
    before: string;
    after: string;
    addFiles: string;
    sendTo: string;
    remove: string;
    savingsKicker: string;
    modeKicker: string;
    modeTitle: string;
    modes: { smart: string; lossless: string; target: string };
    quality: string;
    targetSize: string;
    outputFormat: string;
    original: string;
    batchKicker: string;
    batchTitle: string;
    filesLabel: string;
    exportKicker: string;
    exportTitle: string;
    folderLabel: string;
    change: string;
    runBatch: (count: number) => string;
    running: string;
    done: string;
    reset: string;
    specs: string;
    dragHint: string;
  };
  converter: {
    title: string;
    subtitle: string;
    sourceKicker: string;
    sourceTitle: string;
    addFiles: string;
    codecKicker: string;
    codecTitle: string;
    modes: { quality: string; size: string; copy: string };
    container: string;
    codec: string;
    resolution: string;
    keepRes: string;
    qualityPreset: string;
    qualityOptions: { high: string; balanced: string; compact: string };
    gpuActive: string;
    trimKicker: string;
    trimTitle: string;
    wholeFile: string;
    inPoint: string;
    outPoint: string;
    duration: string;
    pipelineKicker: string;
    pipelineTitle: string;
    mute: string;
    muteHint: string;
    normalize: string;
    normalizeHint: string;
    runBtn: string;
    done: string;
  };
  downloader: {
    title: string;
    subtitle: string;
    urlKicker: string;
    urlTitle: string;
    urlPlaceholder: string;
    paste: string;
    check: string;
    probedBadge: string;
    queueKicker: string;
    queueTitle: string;
    retry: string;
    runningStatus: string;
    pendingStatus: string;
    doneStatus: string;
    errorStatus: string;
    optionsKicker: string;
    optionsTitle: string;
    embedMeta: string;
    embedMetaHint: string;
    sponsorblock: string;
    sponsorblockHint: string;
    subtitles: string;
    subtitlesHint: string;
    clip: string;
    clipHint: string;
    outputKicker: string;
    outputTitle: string;
    template: string;
    downloadNow: string;
    throughput: string;
  };
  tts: {
    title: string;
    subtitle: string;
    scriptKicker: string;
    scriptTitle: string;
    dropHint: string;
    clear: string;
    sampleText: string;
    counter: (words: number, chars: number, secs: number) => string;
    libraryKicker: string;
    libraryTitle: string;
    previewKicker: string;
    previewTitle: string;
    showInFolder: string;
    engineKicker: string;
    engineTitle: string;
    edgeLabel: string;
    edgeSub: string;
    localLabel: string;
    localSub: string;
    rate: string;
    fileName: string;
    generate: string;
    generating: string;
    generated: string;
    voiceTags: {
      plNat: string;
      plNar: string;
      enEd: string;
      ukStu: string;
    };
  };
  kit: {
    compareTitle: string;
    compareSub: string;
    oldLabel: string;
    oldDesc: string;
    newLabel: string;
    newDesc: string;
    panelsTitle: string;
    panelsSub: string;
    widgetsTitle: string;
    widgetsSub: string;
  };
}

const PL: RedesignCopy = {
  isPl: true,
  appName: "Media Studio",
  nav: {
    home: "Pulpit",
    newTask: "Nowe zadanie",
    search: "Szukaj narzędzia…",
    tools: "Narzędzia",
    queue: "Kolejka",
    history: "Historia",
    engines: "Silniki i GPU",
    recentRuns: "Ostatnie zadania",
    pinnedWorkflows: "Przypięte przepływy",
    settings: "Ustawienia",
    collapse: "Zwiń panel",
    expand: "Rozwiń panel",
    densityComfort: "Komfortowy",
    densityCompact: "Kompaktowy",
    active: "Aktywny",
    ready: "Gotowy",
    standby: "Czuwanie",
    defaultBadge: "Domyślny",
    categories: {
      download: "Pobieranie",
      video: "Wideo",
      gif: "GIF",
      image: "Obrazy",
      text: "Tekst i audio",
      pdf: "PDF",
      system: "System",
      generators: "Generatory",
    },
    pages: {
      home: "Start",
      compressor: "Kompresor",
      media_convert: "Konwerter",
      download: "Pobieranie",
      tts: "TTS Studio",
    },
  },
  home: {
    title: "Start",
    subtitle: "Wybierz narzędzie lub upuść pliki, aby rozpocząć.",
    heroKicker: "Szybki start",
    heroTitle: "Wklej link albo upuść pliki",
    heroPlaceholder: "youtube.com/watch?v=… lub przeciągnij PNG, MP4, PDF",
    heroSampleLink: "Testuj link YouTube",
    heroDropDemo: "Symuluj zrzut plików",
    heroBrowse: "Wybierz pliki",
    heroOpenLink: "Otwórz w pobieraniu",
    heroDetected: "Wykryto źródło wideo — gotowe do analizy formatów.",
    pulseKicker: "Aktywność studia",
    pulseLive: "Silniki online",
    pulseCountLabel: "przetworzonych plików",
    pulseLow: "Mniej",
    pulseHigh: "Więcej",
    pulseDays: "Ostatnie 7 dni",
    quickAccess: "Najczęściej używane",
    quickTools: {
      compressor: { name: "Kompresor obrazów", desc: "WebP / JPEG / PNG z podglądem na żywo" },
      download: { name: "Pobieranie wideo", desc: "YouTube, X, TikTok i kolejka wsadowa" },
      media_convert: { name: "Konwerter wideo", desc: "MP4, MKV, H.265 NVENC i przycinanie" },
      tts: { name: "Tekst na mowę", desc: "Głosy neuralne i podgląd fali dźwiękowej" },
    },
    jobsKicker: "Przepływ zadań",
    jobsTitle: "Aktywne i ostatnie",
    jobsViewAll: "Wszystkie zadania",
    savingsKicker: "Oszczędność miejsca",
    savingsLabel: "z limitu 2.5 GB",
    savingsOf: "w tym miesiącu",
    savingsOnTrack: "Świetny wynik",
    activityLabel: "Ostatnie 24 godziny",
    activityFooterLeft: "38 uruchomień",
    activityFooterRight: "1 ponowienie",
    directoryKicker: "Moduły aplikacji",
    directoryTitle: "Wszystkie kategorie narzędzi",
    toolsSuffix: "narzędzia",
    dirItems: {
      download: "Wideo, zdjęcia, relacje i karuzele",
      video: "Konwersja, NVENC i synchronizacja audio",
      gif: "Wideo do GIF oraz edytor klatek",
      image: "Kompresor, kadrowanie, tło AI, upscale",
      text: "TTS, transkrypcja Whisper i OCR",
      pdf: "Łączenie, podział, kompresja i tekst",
      system: "Wyszukiwarka duplikatów mediów",
      generators: "Grafiki z paskami postępu",
    },
  },
  compressor: {
    title: "Kompresor obrazów",
    subtitle: "Zmniejszaj rozmiar plików PNG, JPEG i WebP z podglądem na żywo.",
    compareKicker: "Podgląd porównawczy",
    before: "Oryginał",
    after: "Po kompresji",
    addFiles: "Dodaj",
    sendTo: "Wyślij do",
    remove: "Usuń",
    savingsKicker: "Estymacja rozmiaru",
    modeKicker: "Algorytm",
    modeTitle: "Tryb i jakość",
    modes: { smart: "Inteligentna", lossless: "Bezstratna", target: "Limit KB" },
    quality: "Jakość kompresji",
    targetSize: "Docelowy limit",
    outputFormat: "Format wyjściowy",
    original: "Oryginał",
    batchKicker: "Kolejka wsadowa",
    batchTitle: "Załadowane obrazy",
    filesLabel: "plików",
    exportKicker: "Eksport",
    exportTitle: "Zapis i wykonanie",
    folderLabel: "Folder docelowy",
    change: "Zmień",
    runBatch: (count) => `Kompresuj ${count} plików`,
    running: "Kompresowanie…",
    done: "Gotowe — zapisano wszystkie pliki",
    reset: "Nowy przebieg",
    specs: "Parametry źródła",
    dragHint: "Przeciągnij uchwyt, aby porównać",
  },
  converter: {
    title: "Konwerter wideo i audio",
    subtitle: "Zmień format, rozdzielczość, kodek albo przytnij wybrany fragment.",
    sourceKicker: "Materiał źródłowy",
    sourceTitle: "Wybrane klipy",
    addFiles: "Dodaj klipy",
    codecKicker: "Enkoder",
    codecTitle: "Format i akceleracja",
    modes: { quality: "Jakość", size: "Rozmiar", copy: "Kopia" },
    container: "Kontener / format",
    codec: "Kodek wideo",
    resolution: "Rozdzielczość",
    keepRes: "Oryginał",
    qualityPreset: "Profil jakości",
    qualityOptions: { high: "Wysoka", balanced: "Zbalansowana", compact: "Mały plik" },
    gpuActive: "NVENC aktywny",
    trimKicker: "Przycinanie",
    trimTitle: "Zakres czasu na osi",
    wholeFile: "Cały plik",
    inPoint: "Start (IN)",
    outPoint: "Koniec (OUT)",
    duration: "Czas",
    pipelineKicker: "Potok przetwarzania",
    pipelineTitle: "Opcje audio i eksport",
    mute: "Wycisz ścieżkę audio",
    muteHint: "Usuń dźwięk z pliku wynikowego",
    normalize: "Wyrównaj głośność",
    normalizeHint: "Standard LUFS dla klipów i vlogów",
    runBtn: "Rozpocznij konwersję",
    done: "Konwersja zakończona",
  },
  downloader: {
    title: "Pobieranie wideo",
    subtitle: "Pobieraj filmy i audio z YouTube, X i innych serwisów.",
    urlKicker: "Źródło",
    urlTitle: "Analiza adresu URL",
    urlPlaceholder: "https://youtube.com/watch?v=…",
    paste: "Wklej",
    check: "Sprawdź",
    probedBadge: "Sprawdzono",
    queueKicker: "Kolejka wsadowa",
    queueTitle: "Aktywne pobierania",
    retry: "Ponów",
    runningStatus: "Pobieranie",
    pendingStatus: "Oczekuje",
    doneStatus: "Ukończono",
    errorStatus: "Błąd autoryzacji",
    optionsKicker: "Modyfikatory",
    optionsTitle: "Zachowanie pobierania",
    embedMeta: "Osadź metadane i okładkę",
    embedMetaHint: "Tytuł, kanał i miniatura w pliku",
    sponsorblock: "SponsorBlock",
    sponsorblockHint: "Pomiń bloki sponsorowane",
    subtitles: "Pobierz napisy",
    subtitlesHint: "Języki: PL, EN (.srt)",
    clip: "Przytnij fragment",
    clipHint: "Pobierz tylko wybrany zakres",
    outputKicker: "Nazewnictwo i zapis",
    outputTitle: "Szablon pliku",
    template: "Wzorzec nazwy",
    downloadNow: "Pobierz teraz",
    throughput: "Przepustowość",
  },
  tts: {
    title: "Tekst na mowę",
    subtitle: "Zamieniaj tekst w nagranie głosowe z podglądem fali dźwiękowej.",
    scriptKicker: "Edytor skryptu",
    scriptTitle: "Tekst do odczytania",
    dropHint: "Upuść plik .txt",
    clear: "Wyczyść",
    sampleText:
      "Witaj w nowej wersji Media Studio. Ten podgląd pokazuje układ oparty o modularną siatkę bento — bez typowych okienek systemowych. Każda karta ma jasną rolę: skrypt, wybór lektora, podgląd fali oraz ustawienia eksportu.",
    counter: (words, chars, secs) => `${words} słów · ${chars} znaków · ~00:${String(secs).padStart(2, "0")}`,
    libraryKicker: "Biblioteka głosów",
    libraryTitle: "Wybierz lektora",
    previewKicker: "Odsłuch studyjny",
    previewTitle: "Podgląd fali dźwiękowej",
    showInFolder: "Pokaż w folderze",
    engineKicker: "Silnik syntezy",
    engineTitle: "Przetwarzanie i eksport",
    edgeLabel: "Edge Neural",
    edgeSub: "Głosy chmurowe · wysoka naturalność",
    localLabel: "Lokalny pyttsx3",
    localSub: "Offline · natychmiastowy start",
    rate: "Tempo mowy",
    fileName: "Nazwa i format",
    generate: "Generuj nagranie",
    generating: "Syntezowanie…",
    generated: "Wygenerowano nagranie",
    voiceTags: {
      plNat: "PL · Naturalny",
      plNar: "PL · Narracyjny",
      enEd: "EN · Redakcyjny",
      ukStu: "UK · Studio",
    },
  },
  kit: {
    compareTitle: "Przed vs Po — dlaczego siatka bento?",
    compareSub: "Porównanie obecnego układu (dwie wysokie kolumny / karty jedna pod drugą) z nowym podejściem modularnym.",
    oldLabel: "OBECNIE · Fluent UI / Windows 11",
    oldDesc: "Pionowa lista kart w dwóch kolumnach. Brak hierarchii danych, wszystkie panele wyglądają identycznie.",
    newLabel: "NOWE · Modularna siatka Bento 12 kolumn",
    newDesc: "Każdy kafelek ma własny rytm, wagę wizualną i kompaktowy podgląd na żywo. Skaluje się płynnie dzięki Container Queries.",
    panelsTitle: "Karty i kontrolki (0% Fluent UI)",
    panelsSub: "Warianty powierzchni, segmenty, przełączniki, suwaki, pigułki i paski ścieżek.",
    widgetsTitle: "Mikro-widgety danych z referencji",
    widgetsSub: "Elementy zainspirowane Pulse, Accord, Criterion, Voxwell i Splice.",
  },
};

const EN: RedesignCopy = {
  isPl: false,
  appName: "Media Studio",
  nav: {
    home: "Workspace",
    newTask: "New job",
    search: "Search tools…",
    tools: "Tools",
    queue: "Queue",
    history: "History",
    engines: "Engines & GPU",
    recentRuns: "Recent runs",
    pinnedWorkflows: "Pinned workflows",
    settings: "Settings",
    collapse: "Collapse sidebar",
    expand: "Expand sidebar",
    densityComfort: "Comfortable",
    densityCompact: "Compact",
    active: "Active",
    ready: "Ready",
    standby: "Standby",
    defaultBadge: "Default",
    categories: {
      download: "Download",
      video: "Video",
      gif: "GIF",
      image: "Images",
      text: "Text & Audio",
      pdf: "PDF",
      system: "System",
      generators: "Generators",
    },
    pages: {
      home: "Home",
      compressor: "Compressor",
      media_convert: "Converter",
      download: "Downloader",
      tts: "TTS Studio",
    },
  },
  home: {
    title: "Home",
    subtitle: "Pick a tool or drop files to get started.",
    heroKicker: "Quick start",
    heroTitle: "Paste a link or drop files",
    heroPlaceholder: "youtube.com/watch?v=… or drop PNG, MP4, PDF",
    heroSampleLink: "Try YouTube URL",
    heroDropDemo: "Simulate file drop",
    heroBrowse: "Browse files",
    heroOpenLink: "Open in downloader",
    heroDetected: "Video source detected — ready to probe formats.",
    pulseKicker: "Studio pulse",
    pulseLive: "Engines live",
    pulseCountLabel: "files processed",
    pulseLow: "Low",
    pulseHigh: "High",
    pulseDays: "Last 7 days",
    quickAccess: "Frequently used",
    quickTools: {
      compressor: { name: "Image Compressor", desc: "WebP / JPEG / PNG with live split preview" },
      download: { name: "Video Downloader", desc: "YouTube, X, TikTok & batch queue" },
      media_convert: { name: "Video Converter", desc: "MP4, MKV, H.265 NVENC & trim timeline" },
      tts: { name: "Text to Speech", desc: "Neural voices & waveform preview" },
    },
    jobsKicker: "Pipeline activity",
    jobsTitle: "Active & recent",
    jobsViewAll: "All jobs",
    savingsKicker: "Space saved",
    savingsLabel: "of 2.5 GB goal",
    savingsOf: "this month",
    savingsOnTrack: "On track",
    activityLabel: "Last 24 hours",
    activityFooterLeft: "38 runs",
    activityFooterRight: "1 retry",
    directoryKicker: "App modules",
    directoryTitle: "All tool categories",
    toolsSuffix: "tools",
    dirItems: {
      download: "Video, photos, stories & carousels",
      video: "Transcoding, NVENC & audio sync",
      gif: "Video to GIF & frame optimizer",
      image: "Compress, crop, remove bg, upscale",
      text: "TTS, Whisper transcription & OCR",
      pdf: "Merge, split, compress & extract text",
      system: "Duplicate media finder",
      generators: "Progress bar graphics generator",
    },
  },
  compressor: {
    title: "Image Compressor",
    subtitle: "Shrink PNG, JPEG, and WebP files with a live comparison preview.",
    compareKicker: "Live comparison",
    before: "Original",
    after: "Compressed",
    addFiles: "Add",
    sendTo: "Send to",
    remove: "Remove",
    savingsKicker: "Size estimate",
    modeKicker: "Algorithm",
    modeTitle: "Mode & quality",
    modes: { smart: "Smart", lossless: "Lossless", target: "Target KB" },
    quality: "Compression quality",
    targetSize: "Target limit",
    outputFormat: "Output format",
    original: "Original",
    batchKicker: "Batch queue",
    batchTitle: "Loaded images",
    filesLabel: "files",
    exportKicker: "Export",
    exportTitle: "Save & run",
    folderLabel: "Destination folder",
    change: "Change",
    runBatch: (count) => `Compress ${count} files`,
    running: "Compressing…",
    done: "Done — all files saved",
    reset: "Run again",
    specs: "Source specs",
    dragHint: "Drag handle to compare",
  },
  converter: {
    title: "Video & Audio Converter",
    subtitle: "Change format, resolution, codec, or trim a clip.",
    sourceKicker: "Source media",
    sourceTitle: "Selected clips",
    addFiles: "Add clips",
    codecKicker: "Encoder",
    codecTitle: "Format & acceleration",
    modes: { quality: "Quality", size: "Target size", copy: "Stream copy" },
    container: "Container / format",
    codec: "Video codec",
    resolution: "Resolution",
    keepRes: "Original",
    qualityPreset: "Quality preset",
    qualityOptions: { high: "High", balanced: "Balanced", compact: "Small file" },
    gpuActive: "NVENC active",
    trimKicker: "Trim",
    trimTitle: "Timeline range",
    wholeFile: "Whole file",
    inPoint: "Start (IN)",
    outPoint: "End (OUT)",
    duration: "Duration",
    pipelineKicker: "Pipeline",
    pipelineTitle: "Audio options & export",
    mute: "Mute audio track",
    muteHint: "Strip audio from output file",
    normalize: "Normalize loudness",
    normalizeHint: "Target LUFS for clips & vlogs",
    runBtn: "Start conversion",
    done: "Conversion complete",
  },
  downloader: {
    title: "Video Downloader",
    subtitle: "Download videos and audio from YouTube, X, and other sites.",
    urlKicker: "Source",
    urlTitle: "URL inspector",
    urlPlaceholder: "https://youtube.com/watch?v=…",
    paste: "Paste",
    check: "Check",
    probedBadge: "Probed",
    queueKicker: "Batch queue",
    queueTitle: "Active downloads",
    retry: "Retry",
    runningStatus: "Downloading",
    pendingStatus: "Queued",
    doneStatus: "Completed",
    errorStatus: "Auth required",
    optionsKicker: "Modifiers",
    optionsTitle: "Download behavior",
    embedMeta: "Embed metadata & cover",
    embedMetaHint: "Title, channel & thumbnail tags",
    sponsorblock: "SponsorBlock",
    sponsorblockHint: "Skip sponsored segments",
    subtitles: "Download subtitles",
    subtitlesHint: "Languages: EN, PL (.srt)",
    clip: "Trim section",
    clipHint: "Fetch only selected timestamp range",
    outputKicker: "Naming & output",
    outputTitle: "File template",
    template: "Filename pattern",
    downloadNow: "Download now",
    throughput: "Throughput",
  },
  tts: {
    title: "Text to Speech",
    subtitle: "Turn text into speech with an interactive waveform preview.",
    scriptKicker: "Script composer",
    scriptTitle: "Text to synthesize",
    dropHint: "Drop a .txt file",
    clear: "Clear",
    sampleText:
      "Welcome to the new Media Studio concept. This preview showcases a modular Bento grid without Windows-style panels. Each tile has a clear purpose: script editor, voice library, waveform preview, and export settings.",
    counter: (words, chars, secs) => `${words} words · ${chars} chars · ~00:${String(secs).padStart(2, "0")}`,
    libraryKicker: "Voice library",
    libraryTitle: "Select voice",
    previewKicker: "Studio preview",
    previewTitle: "Waveform playback",
    showInFolder: "Show in folder",
    engineKicker: "Synthesis engine",
    engineTitle: "Processing & export",
    edgeLabel: "Edge Neural",
    edgeSub: "Cloud voices · natural cadence",
    localLabel: "Local pyttsx3",
    localSub: "Offline · instant start",
    rate: "Speech rate",
    fileName: "Filename & format",
    generate: "Generate audio",
    generating: "Synthesizing…",
    generated: "Audio generated",
    voiceTags: {
      plNat: "PL · Natural",
      plNar: "PL · Narration",
      enEd: "EN · Editorial",
      ukStu: "UK · Studio",
    },
  },
  kit: {
    compareTitle: "Before vs After — why Bento Grid?",
    compareSub: "Comparing the current two-column / stacked Fluent layout against the new modular 12-column system.",
    oldLabel: "CURRENT · Fluent UI / Windows 11",
    oldDesc: "Stacked cards in two tall columns. Flat hierarchy where every panel looks the same.",
    newLabel: "NEW · Modular 12-Column Bento Grid",
    newDesc: "Each tile carries its own weight, live data density, and clean visual rhythm via CSS Container Queries.",
    panelsTitle: "Cards & Controls (0% Fluent UI)",
    panelsSub: "Surface variants, segmented controls, switches, sliders, pills, and path bars.",
    widgetsTitle: "Reference Micro-Widgets",
    widgetsSub: "Patterns adapted from Pulse, Accord, Criterion, Voxwell, and Splice.",
  },
};

export function useRedesignCopy(): RedesignCopy {
  const { i18n } = useTranslation();
  return i18n.language.startsWith("en") ? EN : PL;
}
