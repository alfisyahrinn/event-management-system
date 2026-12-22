<?php

return [
    /*
    | Password pre-filled on the login form and given to the demo account, in the local environment only.
    */
    'demo_password' => env('PIM_DEMO_PASSWORD', 'pim2026'),

    /*
    | Password for the first Super Admin created by the seeder. Required outside local/testing:
    | when empty, the seeder generates a random one and prints it once.
    */
    'seed_password' => env('PIM_SEED_PASSWORD'),
];
