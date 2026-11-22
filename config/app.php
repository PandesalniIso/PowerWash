<?php
return [
    'timezone' => 'Asia/Manila',
    'session_lifetime' => 28800,
    // Real backend deliveries are saved locally until an email provider is configured.
    // Set mail_transport to mail only after configuring PHP's mail delivery.
    'mail_transport' => 'outbox',
    'from_email' => 'powerwash@localhost',
    // This package does not contain an external SMS provider adapter.
    'phone_transport' => 'outbox',
];
