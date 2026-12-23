<!DOCTYPE html>
<html lang="id">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title inertia>{{ config('app.name') }}</title>
        <meta name="description" content="Sistem manajemen acara dan Lucky Draw panggung interaktif untuk PT Pupuk Iskandar Muda (PIM) dengan kartu misterius 3D dan sinkronisasi layar panggung realtime.">
        <meta property="og:title" content="PIM Event Management System">
        <meta property="og:type" content="website">
        <meta name="app-base" content="{{ request()->getBasePath() }}">
        {{-- WebSocket settings are read at runtime from the server, so one build works on every machine. Empty = no WebSocket (polling). --}}
        <meta name="realtime" content="{{ config('broadcasting.default') === 'reverb' && config('broadcasting.connections.reverb.key') && config('broadcasting.connections.reverb.options.host') ? json_encode(['key' => config('broadcasting.connections.reverb.key'), 'host' => config('broadcasting.connections.reverb.options.host'), 'port' => (int) config('broadcasting.connections.reverb.options.port'), 'scheme' => config('broadcasting.connections.reverb.options.scheme')]) : '' }}">
        <link rel="icon" href="{{ asset('assets/aistudio/image_1a5152ea.png') }}">
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Sora:wght@600;700;800&display=swap" rel="stylesheet">
        @viteReactRefresh
        @vite(['resources/js/app.tsx'])
        @inertiaHead
    </head>
    <body class="bg-[#F3F7FC] text-[#102A43] antialiased">
        @inertia
    </body>
</html>
