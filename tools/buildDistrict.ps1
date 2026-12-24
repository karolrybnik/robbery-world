# Uruchom z katalogu gry. Domyślnie działa bez sieci na lokalnych danych.
param(
    [ValidateRange(1000,42533)][int]$Limit = 42533,
    [switch]$Prepare,
    [string]$Blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
)
$ErrorActionPreference = 'Stop'
if ((Get-Location).Path -ne (Split-Path -Parent $PSScriptRoot)) {
    throw 'Uruchom skrypt z katalogu gry.'
}
$cache = Join-Path (Get-Location) 'node_modules\.rybnik'
New-Item -ItemType Directory -Force -Path $cache | Out-Null
if ($Prepare) {
    $oldTmp = $env:TMP
    $oldTemp = $env:TEMP
    try {
        $env:TEMP = $cache
        $env:TMP = $cache
        if (!(Test-Path -LiteralPath "$cache\gis\shapely")) {
            python -B -m pip install --no-cache-dir --disable-pip-version-check --only-binary=:all: --target "$cache\gis" pyproj==3.8.0 shapely==2.2.0
            if ($LASTEXITCODE) { throw 'Nie udalo sie pobrac bibliotek GIS.' }
        }
    } finally {
        $env:TEMP = $oldTemp
        $env:TMP = $oldTmp
    }
    $base = 'https://opendata.geoportal.gov.pl/InneDane'
    function Get-RybnikArchivePart([string]$Name,[string]$Path,[long]$Length,[string]$Range) {
        $output = Join-Path $cache $Name
        if ((Test-Path -LiteralPath $output) -and (Get-Item -LiteralPath $output).Length -eq $Length) { return }
        $options = @('-fsSL','--retry','2','--max-filesize',"$Length")
        if ($Range) { $options += @('--range',$Range) }
        curl.exe @options -o "$output.part" "$base/$Path"
        if ($LASTEXITCODE -or (Get-Item -LiteralPath "$output.part").Length -ne $Length) {
            throw "Niepoprawny rozmiar $Name. Sprawdz wersje danych Geoportalu."
        }
        Move-Item -LiteralPath "$output.part" -Destination $output -Force
    }
    Get-RybnikArchivePart 'lod1.zip' 'Budynki3D/LOD1/2024/24/2473.zip' 10644151
    Get-RybnikArchivePart 'lod2.zip' 'Budynki3D/LOD2/2473_gml.zip' 19162296
    # Tylko cztery arkusze dla pilota. Zakresy ze spisu ZIP o wielkości 2816980992.
    Get-RybnikArchivePart 'trees-north.bin' 'Drzewa3D/LOD1/2023/24/2473.zip' 48853274 '1352562359-1401415632'
    Get-RybnikArchivePart 'trees-south.bin' 'Drzewa3D/LOD1/2023/24/2473.zip' 35616461 '1487529970-1523146430'
}
python -B tools/matchRybnik.py --limit $Limit
if ($LASTEXITCODE) { throw 'Blad dopasowania GIS. Zweryfikuj dane lub uruchom z -Prepare.' }
& $Blender --background --factory-startup --offline-mode --disable-autoexec --python-exit-code 1 --python tools/buildDistrict.py
if ($LASTEXITCODE) { throw 'Blad eksportu z Blendera.' }
node tools/packDistrict.js $Limit
if ($LASTEXITCODE) { throw 'Blad podzialu miasta.' }
node --test --test-reporter=spec tests/districtPilot.test.js tests/districtStream.test.js
if ($LASTEXITCODE) { throw 'Sprawdz walidacje modeli.' }
