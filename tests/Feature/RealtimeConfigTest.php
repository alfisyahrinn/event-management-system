<?php

namespace Tests\Feature;

use App\Support\Realtime;
use Tests\TestCase;

class RealtimeConfigTest extends TestCase
{
    public function test_pusher_config_needs_key_and_cluster_and_never_exposes_the_secret(): void
    {
        config(['broadcasting.default' => 'pusher', 'broadcasting.connections.pusher.key' => 'pub-key',
            'broadcasting.connections.pusher.secret' => 'very-secret', 'broadcasting.connections.pusher.options.cluster' => 'ap1']);

        $this->assertSame(['driver' => 'pusher', 'key' => 'pub-key', 'cluster' => 'ap1'], Realtime::clientConfig());
        $this->assertStringNotContainsString('very-secret', json_encode(Realtime::clientConfig()));

        config(['broadcasting.connections.pusher.options.cluster' => null]);
        $this->assertNull(Realtime::clientConfig());
    }

    public function test_reverb_needs_key_and_host_and_other_drivers_mean_polling(): void
    {
        config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'k', 'broadcasting.connections.reverb.options.host' => 'ws.example.com']);
        $this->assertSame('reverb', Realtime::clientConfig()['driver']);

        config(['broadcasting.connections.reverb.key' => '']);
        $this->assertNull(Realtime::clientConfig());

        config(['broadcasting.default' => 'null']);
        $this->assertNull(Realtime::clientConfig());
    }
}
