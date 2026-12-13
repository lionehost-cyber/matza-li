param([Parameter(Mandatory)][string]$CsvPath)
$ErrorActionPreference = 'Stop'
$countries = [ordered]@{}
$priority = @{'large_airport'=0; 'medium_airport'=1; 'small_airport'=2}
$rows = Import-Csv -LiteralPath $CsvPath -Encoding utf8 |
    Where-Object { $_.scheduled_service -eq 'yes' -and $_.iata_code -cmatch '^[A-Z]{3}$' -and
        $_.iso_country -cmatch '^[A-Z]{2}$' -and $_.type -in $priority.Keys } |
    Sort-Object iso_country,@{Expression={$priority[$_.type]}},municipality,name
$seen = [System.Collections.Generic.HashSet[string]]::new()
foreach ($row in $rows) {
    if (!$seen.Add($row.iata_code)) { continue }
    if (!$countries.Contains($row.iso_country)) {
        $countries[$row.iso_country] = [System.Collections.Generic.List[object]]::new()
    }
    $countries[$row.iso_country].Add(@($row.iata_code, $row.municipality, $row.name))
}
$output = Join-Path (Split-Path $PSScriptRoot) 'web/airports.json'
[IO.File]::WriteAllText($output, (ConvertTo-Json -InputObject $countries -Depth 5 -Compress), [Text.UTF8Encoding]::new($false))
Write-Output "Included $($seen.Count) scheduled airports across $($countries.Count) countries and territories."
