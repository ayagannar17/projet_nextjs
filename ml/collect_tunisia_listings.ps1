param([int]$MaxPages = 250)

$ErrorActionPreference = "Stop"

function Get-PlainText([string]$Value) {
    $withoutTags = [regex]::Replace($Value, "<[^>]+>", " ")
    $decoded = [System.Net.WebUtility]::HtmlDecode($withoutTags)
    return [regex]::Replace($decoded, "\s+", " ").Trim()
}

function Get-ListValue([string]$Block, [string]$ClassName) {
    $pattern = '<li[^>]*class="[^"]*' + [regex]::Escape($ClassName) + '[^"]*"[^>]*>(.*?)</li>'
    $match = [regex]::Match(
        $Block,
        $pattern,
        [System.Text.RegularExpressions.RegexOptions]::Singleline
    )
    if (-not $match.Success) {
        return ""
    }

    return Get-PlainText $match.Groups[1].Value
}

$snapshotDate = (Get-Date).ToString("yyyy-MM-dd")
$records = New-Object "System.Collections.Generic.List[object]"
$seenIds = @{}
$skipped = [ordered]@{
    duplicate = 0
    missingLinkOrPrice = 0
    nonRegularPrice = 0
    invalidPath = 0
    invalidFields = 0
}
$page = 1
$finished = $false

while ($page -le $MaxPages) {
    $uri = "https://www.automobile.tn/fr/occasion/$page"
    $response = Invoke-WebRequest -Uri $uri -UseBasicParsing -TimeoutSec 30
    $html = $response.Content
    $cards = [regex]::Matches($html, '<div\s+data-key="(?<id>\d+)">')

    if ($cards.Count -eq 0) {
        if ($page -eq 1) {
            throw "No listings were found on $uri."
        }
        $finished = $true
        break
    }

    $newCardIds = 0
    for ($index = 0; $index -lt $cards.Count; $index++) {
        $start = $cards[$index].Index
        $end = if ($index + 1 -lt $cards.Count) {
            $cards[$index + 1].Index
        } else {
            $html.Length
        }
        $block = $html.Substring($start, $end - $start)
        $sourceId = $cards[$index].Groups["id"].Value

        if ($seenIds.ContainsKey($sourceId)) {
            $skipped.duplicate++
            continue
        }
        $newCardIds++

        $link = [regex]::Match(
            $block,
            '<a class="occasion-link-overlay" href="(?<url>[^"]+)"'
        )
        $price = [regex]::Match(
            $block,
            '<div class="price">.*?<span[^>]*class="[^"]*price-type[^"]*"[^>]*>(?<type>.*?)</span>\s*(?<amount>[\d\s]+)\s*<span[^>]*class="suffix"[^>]*>DT</span>',
            [System.Text.RegularExpressions.RegexOptions]::Singleline
        )
        if (-not $link.Success -or -not $price.Success) {
            $skipped.missingLinkOrPrice++
            continue
        }

        $priceType = Get-PlainText $price.Groups["type"].Value
        if ($priceType) {
            $skipped.nonRegularPrice++
            continue
        }

        $path = [regex]::Match(
            $link.Groups["url"].Value,
            '^/fr/occasion/(?<make>[^/]+)/(?<model>[^/]+)/(?<id>\d+)$'
        )
        if (-not $path.Success) {
            $skipped.invalidPath++
            continue
        }

        $yearText = Get-ListValue $block "year"
        $mileageText = Get-ListValue $block "road"
        $priceText = $price.Groups["amount"].Value -replace "\s", ""
        $yearMatch = [regex]::Match($yearText, '\b(19|20)\d{2}\b')
        $mileageMatch = [regex]::Match($mileageText, '([\d\s]+)\s*km')
        if (
            -not $yearMatch.Success -or
            -not $mileageMatch.Success -or
            $priceText -notmatch '^\d+$'
        ) {
            $skipped.invalidFields++
            continue
        }

        $year = [int]$yearMatch.Value
        $mileage = [int]($mileageMatch.Groups[1].Value -replace "\s", "")
        $titleMatch = [regex]::Match($block, '<h2[^>]*>(.*?)</h2>', [System.Text.RegularExpressions.RegexOptions]::Singleline)

        $records.Add([pscustomobject]@{
            sourceId       = $sourceId
            sourceUrl      = "https://www.automobile.tn$($link.Groups['url'].Value)"
            snapshotDate   = $snapshotDate
            manufacturer   = $path.Groups["make"].Value.Replace("-", " ").ToUpperInvariant()
            modelSlug      = $path.Groups["model"].Value
            title          = if ($titleMatch.Success) { Get-PlainText $titleMatch.Groups[1].Value } else { "" }
            year           = $year
            mileageKm      = $mileage
            fuel           = Get-ListValue $block "fuel"
            gearbox        = Get-ListValue $block "boite"
            drive          = Get-ListValue $block "transmission"
            fiscalPowerCv  = [int](([regex]::Match((Get-ListValue $block "horsepower"), '\d+')).Value)
            priceTnd       = [int]$priceText
        })
        $seenIds[$sourceId] = $true
    }

    Write-Output "Page $page : $($cards.Count) listings read; $($records.Count) usable records."
    if ($page -eq 1 -and $records.Count -eq 0) {
        throw "Listing extraction failed. Skipped: $($skipped | ConvertTo-Json -Compress)"
    }
    if ($newCardIds -eq 0) {
        $finished = $true
        break
    }
    $page++
    Start-Sleep -Milliseconds 400
}

if (-not $finished) {
    throw "Collection reached the $MaxPages-page limit before finding the end of listings."
}

if ($records.Count -lt 100) {
    throw "Collection incomplete: only $($records.Count) listings have usable prices."
}

$outputPath = Join-Path $PSScriptRoot "tunisia_used_car_ads.csv"
$records | Export-Csv -Path $outputPath -NoTypeInformation -Encoding UTF8
Write-Output "Saved $($records.Count) listings with prices in TND to $outputPath"
