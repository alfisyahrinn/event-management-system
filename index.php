<?php

// Shared-hosting front door: the web server serves the project folder, Laravel lives in public/.
// The URL stays free of "/public" because .htaccess sends every request here.
require __DIR__.'/public/index.php';
