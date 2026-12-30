using namespace System.Security.Cryptography
using namespace System.Security.Cryptography.X509Certificates

# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

$ErrorActionPreference = 'Stop'
$start = [DateTimeOffset]::UtcNow.Date.AddDays(-1)
$issuerKey = [RSA]::Create(3072)
try {
    $request = [CertificateRequest]::new('CN=Duskcue test relay CA', $issuerKey, [HashAlgorithmName]::SHA256, [RSASignaturePadding]::Pkcs1)
    $request.CertificateExtensions.Add([X509BasicConstraintsExtension]::new($true, $true, 0, $true))
    $request.CertificateExtensions.Add([X509KeyUsageExtension]::new([X509KeyUsageFlags]::KeyCertSign, $true))
    $request.CertificateExtensions.Add([X509SubjectKeyIdentifierExtension]::new($request.PublicKey, $false))
    $issuer = $request.CreateSelfSigned($start, $start.AddYears(5))
    $fixture = [X509Certificate2]::CreateFromPem([IO.File]::ReadAllText((Join-Path $PSScriptRoot 'relay-localhost-cert.pem')))
    try {
        $leaf = [CertificateRequest]::new([X500DistinguishedName]::new('CN=localhost'), $fixture.PublicKey, [HashAlgorithmName]::SHA256, [RSASignaturePadding]::Pkcs1)
        $leaf.CertificateExtensions.Add([X509BasicConstraintsExtension]::new($false, $false, 0, $true))
        $leaf.CertificateExtensions.Add([X509KeyUsageExtension]::new([X509KeyUsageFlags]'DigitalSignature,KeyEncipherment', $true))
        $usage = [OidCollection]::new()
        [void]$usage.Add([Oid]::new('1.3.6.1.5.5.7.3.1'))
        $leaf.CertificateExtensions.Add([X509EnhancedKeyUsageExtension]::new($usage, $false))
        $names = [SubjectAlternativeNameBuilder]::new()
        $names.AddDnsName('localhost')
        $leaf.CertificateExtensions.Add($names.Build())
        $server = $leaf.Create($issuer, $start, $start.AddDays(790), [RandomNumberGenerator]::GetBytes(16))
        try {
            [IO.File]::WriteAllText((Join-Path $PSScriptRoot 'relay-ca.pem'), $issuer.ExportCertificatePem() + "`n", [Text.Encoding]::ASCII)
            [IO.File]::WriteAllText((Join-Path $PSScriptRoot 'relay-server.pem'), $server.ExportCertificatePem() + "`n", [Text.Encoding]::ASCII)
        } finally { $server.Dispose() }
    } finally { $fixture.Dispose(); $issuer.Dispose() }
} finally { $issuerKey.Dispose() }
