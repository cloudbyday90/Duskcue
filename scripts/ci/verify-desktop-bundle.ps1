# Duskcue — Self-hosted media streaming server
# Copyright (C) 2026-2026 Duskcue Contributors
# Licensed under AGPL-3.0. See LICENSE for details.

param(
    [Parameter(Mandatory)]
    [ValidateSet('deb', 'nsis', 'app')]
    [string] $Kind,
    [string] $Root = (Join-Path $PSScriptRoot '../../target/debug/bundle')
)

$ErrorActionPreference = 'Stop'

function Get-BundleEntry([string] $Directory, [string] $Pattern, [bool] $IsDirectory = $false) {
    $matchesFound = @(Get-ChildItem -LiteralPath $Directory -Filter $Pattern -Force)
    if ($matchesFound.Count -ne 1 -or $matchesFound[0].PSIsContainer -ne $IsDirectory -or
            $matchesFound[0].LinkType -or (!$IsDirectory -and !$matchesFound[0].Length)) {
        throw "Expected exactly one regular, nonempty bundle entry matching $Pattern."
    }
    return $matchesFound[0]
}

switch ($Kind) {
    'deb' {
        $package = Get-BundleEntry (Join-Path $Root 'deb') '*.deb'
        $destination = [System.IO.Directory]::CreateTempSubdirectory('duskcue-bundle-')
        try {
            dpkg-deb --extract $package.FullName $destination.FullName
            if ($LASTEXITCODE) { throw 'Debian package extraction failed.' }
            $binary = Get-BundleEntry (Join-Path $destination.FullName 'usr/bin') 'duskcue-desktop'
            if (!($binary.UnixFileMode -band [System.IO.UnixFileMode]::UserExecute)) {
                throw 'The Debian application is missing executable permission.'
            }
            $header = Get-Content -LiteralPath $binary.FullName -AsByteStream -TotalCount 4
            if (($header -join ',') -ne '127,69,76,70') {
                throw 'Debian application is missing its ELF header.'
            }
        } finally {
            $destination.Delete($true)
        }
    }
    'nsis' {
        $package = Get-BundleEntry (Join-Path $Root 'nsis') '*-setup.exe'
        $stream = $package.OpenRead()
        try {
            if ($stream.ReadByte() -ne 0x4d -or $stream.ReadByte() -ne 0x5a) {
                throw 'Windows installer is missing its executable header.'
            }
        } finally {
            $stream.Dispose()
        }
    }
    'app' {
        $package = Get-BundleEntry (Join-Path $Root 'macos') '*.app' $true
        $contents = Join-Path $package.FullName 'Contents'
        $plist = Get-BundleEntry $contents 'Info.plist'
        $identifier = plutil -extract CFBundleIdentifier raw $plist.FullName
        if ($LASTEXITCODE -or $identifier -cne 'com.duskcue.desktop') {
            throw 'Unexpected macOS bundle identifier.'
        }
        $binary = plutil -extract CFBundleExecutable raw $plist.FullName
        if ($LASTEXITCODE -or $binary -notmatch '^[a-zA-Z0-9_.-]+$') {
            throw 'Invalid macOS bundle executable name.'
        }
        $null = Get-BundleEntry (Join-Path $contents 'MacOS') $binary
    }
}

Write-Output "Verified $Kind bundle $($package.Name)"
