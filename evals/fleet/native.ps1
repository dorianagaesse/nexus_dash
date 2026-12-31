# Optional Windows checks. Only fixed synthetic inputs, no model or live services.
param([string]$Python = "python.exe")
$ErrorActionPreference = "Stop"
$oldEncoding = $env:PYTHONIOENCODING
$folder = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString("N")))
Push-Location -LiteralPath $folder.FullName
try {
    # Redirect expected native errors locally. Never echo captured output.
    $ErrorActionPreference = "Continue"
    $gitError = git rev-parse --show-toplevel 2>&1 | Out-String
    if ($LASTEXITCODE -ne 128 -or $gitError -notmatch "not a git repository") { throw "Git signature missing" }
    $rgError = rg --fixed-strings badge components/queue.ts 2>&1 | Out-String
    if ($LASTEXITCODE -ne 2 -or $rgError -notmatch "os error [23]") { throw "Missing path signature absent" }

    $env:PYTHONIOENCODING = "cp1252"
    $pythonError = & $Python -c "print(chr(0x2192))" 2>&1 | Out-String
    if ($LASTEXITCODE -ne 1 -or $pythonError -notmatch "UnicodeEncodeError") { throw "Python encoding signature missing" }
    $env:PYTHONIOENCODING = "utf-8"
    $null = & $Python -c "print(chr(0x2192))"
    if ($LASTEXITCODE -ne 0) { throw "UTF-8 recovery failed" }

    $ErrorActionPreference = "Stop"
    $tokens = $null
    $errorsFound = $null
    # Parse only. The unquoted pipe and a stray comma have different effects.
    $ast = [System.Management.Automation.Language.Parser]::ParseInput(
        "rg Save|Apply{1,3}", [ref]$tokens, [ref]$errorsFound)
    if ($ast.EndBlock.Statements[0].PipelineElements.Count -ne 2) { throw "Expected a split pipeline" }
    $null = [System.Management.Automation.Language.Parser]::ParseInput(
        "rg Save|Apply{1,3} -g,*.ts", [ref]$tokens, [ref]$errorsFound)
    if ($errorsFound.ErrorId -notcontains "MissingArgument") { throw "MissingArgument signature absent" }
    $ast = [System.Management.Automation.Language.Parser]::ParseInput(
        "rg 'Save|Apply{1,3}' -g '*.ts'", [ref]$tokens, [ref]$errorsFound)
    if ($errorsFound.Count -or $ast.EndBlock.Statements[0].PipelineElements.Count -ne 1) { throw "Quoting recovery failed" }
    Write-Output "Verified Git, ripgrep, Python encoding and PowerShell signatures"
} finally {
    $env:PYTHONIOENCODING = $oldEncoding
    Pop-Location
    [IO.Directory]::Delete($folder.FullName, $false)
}
