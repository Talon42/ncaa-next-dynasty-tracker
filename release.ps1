param(
    [Parameter(Position = 0)]
    [string]$Version
)

$ErrorActionPreference = 'Stop'

$TagName = "v$Version"
$CommitMessage = "Bump version to $Version"
$TagMessage = "Dynasty Tracker $TagName"
$ReleaseState = "BeforeVersionBump"

function Write-Step {
    param([string]$Message)
    Write-Host $Message -ForegroundColor Cyan
}

function Write-WarningLine {
    param([string]$Message)
    Write-Host $Message -ForegroundColor Yellow
}

function Invoke-CheckedCommand {
    param(
        [string]$Command,
        [string[]]$Arguments,
        [string]$FailureMessage
    )

    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$FailureMessage (exit code $LASTEXITCODE)"
    }
}

function Get-CheckedCommandOutput {
    param(
        [string]$Command,
        [string[]]$Arguments,
        [string]$FailureMessage
    )

    $output = & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$FailureMessage (exit code $LASTEXITCODE)"
    }

    return $output
}

function Assert-ToolAvailable {
    param([string]$Name)

    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Required tool '$Name' was not found on PATH."
    }
}

function Assert-RepoRoot {
    if (-not (Test-Path ".git")) {
        throw "Run this script from the repository root: F:\Dynasty Tracker"
    }
    if (-not (Test-Path "package.json")) {
        throw "package.json was not found. Run this script from the repository root."
    }
    if (-not (Test-Path "package-lock.json")) {
        throw "package-lock.json was not found. Run this script from the repository root."
    }
}

function Assert-CleanWorkingTree {
    $status = Get-CheckedCommandOutput "git" @("status", "--porcelain") "Failed to check git status"
    if ($status) {
        throw "Working tree is not clean. Commit, stash, or discard local changes before releasing."
    }
}

function Get-PackageVersion {
    $package = Get-Content -Raw -Path "package.json" | ConvertFrom-Json
    return [string]$package.version
}

function Assert-StableVersion {
    param([string]$Value)

    if ($Value -notmatch '^\d+\.\d+\.\d+$') {
        throw "Version must be a stable SemVer value like 0.11.0. Do not include a leading 'v'."
    }
}

function Compare-StableVersion {
    param(
        [string]$Left,
        [string]$Right
    )

    $leftParts = $Left.Split('.') | ForEach-Object { [int]$_ }
    $rightParts = $Right.Split('.') | ForEach-Object { [int]$_ }

    for ($i = 0; $i -lt 3; $i++) {
        if ($leftParts[$i] -gt $rightParts[$i]) {
            return 1
        }
        if ($leftParts[$i] -lt $rightParts[$i]) {
            return -1
        }
    }

    return 0
}

function Assert-VersionBumped {
    param([string]$ExpectedVersion)

    $package = Get-Content -Raw -Path "package.json" | ConvertFrom-Json
    if ([string]$package.version -ne $ExpectedVersion) {
        throw "package.json version is '$($package.version)', expected '$ExpectedVersion'."
    }

    $lock = Get-Content -Raw -Path "package-lock.json" | ConvertFrom-Json
    if ([string]$lock.version -ne $ExpectedVersion) {
        throw "package-lock.json version is '$($lock.version)', expected '$ExpectedVersion'."
    }

    $rootPackage = $lock.packages.PSObject.Properties[""].Value
    if ($rootPackage -and [string]$rootPackage.version -ne $ExpectedVersion) {
        throw "package-lock.json root package version is '$($rootPackage.version)', expected '$ExpectedVersion'."
    }
}

function Assert-OnlyVersionFilesChanged {
    $status = Get-CheckedCommandOutput "git" @("status", "--porcelain") "Failed to check changed files"
    foreach ($line in $status) {
        $path = $line.Substring(3)
        if ($path -ne "package.json" -and $path -ne "package-lock.json") {
            throw "Unexpected changed file '$path'. Only package.json and package-lock.json should change during release prep."
        }
    }
}

try {
    Write-Step "Checking release inputs..."
    if ([string]::IsNullOrWhiteSpace($Version)) {
        throw "Usage: .\release.ps1 0.11.0"
    }

    Assert-StableVersion $Version
    Assert-ToolAvailable "git"
    Assert-ToolAvailable "npm"
    Assert-RepoRoot

    Write-Step "Checking repository state..."
    $branch = Get-CheckedCommandOutput "git" @("branch", "--show-current") "Failed to check current branch"
    if ($branch -ne "main") {
        throw "Release must be run from main. Current branch is '$branch'."
    }

    Assert-CleanWorkingTree

    $originUrl = Get-CheckedCommandOutput "git" @("remote", "get-url", "origin") "Missing required git remote 'origin'"

    Write-Step "Fetching latest main and tags..."
    Invoke-CheckedCommand "git" @("pull", "--ff-only") "Failed to fast-forward main"
    Assert-CleanWorkingTree
    Invoke-CheckedCommand "git" @("fetch", "--tags", "origin") "Failed to fetch tags"

    Write-Step "Checking version and tag availability..."
    $currentVersion = Get-PackageVersion
    Assert-StableVersion $currentVersion
    if ((Compare-StableVersion $Version $currentVersion) -le 0) {
        throw "Requested version '$Version' must be greater than current version '$currentVersion'."
    }

    $localTag = Get-CheckedCommandOutput "git" @("tag", "--list", $TagName) "Failed to check local tags"
    if ($localTag) {
        throw "Local tag '$TagName' already exists."
    }

    & git ls-remote --exit-code --tags origin "refs/tags/$TagName" *> $null
    if ($LASTEXITCODE -eq 0) {
        throw "Remote tag '$TagName' already exists."
    }
    if ($LASTEXITCODE -ne 2) {
        throw "Failed to check remote tag '$TagName' (exit code $LASTEXITCODE)."
    }

    Write-Step "Bumping version to $Version..."
    Invoke-CheckedCommand "npm" @("version", $Version, "--no-git-tag-version") "Failed to bump npm version"
    $ReleaseState = "VersionFilesChanged"
    Assert-VersionBumped $Version
    Assert-OnlyVersionFilesChanged

    Write-Step "Running npm run build..."
    Invoke-CheckedCommand "npm" @("run", "build") "Build failed"
    Assert-OnlyVersionFilesChanged

    Write-WarningLine ""
    Write-WarningLine "Ready to release:"
    Write-WarningLine "- Origin: $originUrl"
    Write-WarningLine "- Branch: main"
    Write-WarningLine "- Version: $Version"
    Write-WarningLine "- Tag: $TagName"
    Write-WarningLine "- Commit: $CommitMessage"
    $answer = Read-Host "Continue? [y/N]"
    if ($answer -ne "y" -and $answer -ne "Y") {
        Write-WarningLine "Release cancelled. Version files were left changed."
        Write-WarningLine "To undo: git restore package.json package-lock.json"
        exit 1
    }

    Write-Step "Creating version commit..."
    Invoke-CheckedCommand "git" @("add", "package.json", "package-lock.json") "Failed to stage version files"
    Invoke-CheckedCommand "git" @("commit", "-m", $CommitMessage) "Failed to create version commit"
    $ReleaseState = "Committed"

    Write-Step "Creating annotated tag $TagName..."
    Invoke-CheckedCommand "git" @("tag", "-a", $TagName, "-m", $TagMessage) "Failed to create release tag"
    $ReleaseState = "Tagged"

    Write-Step "Pushing main..."
    Invoke-CheckedCommand "git" @("push", "origin", "main") "Failed to push main"
    $ReleaseState = "MainPushed"

    Write-Step "Pushing tag $TagName..."
    Invoke-CheckedCommand "git" @("push", "origin", $TagName) "Failed to push release tag"
    $ReleaseState = "TagPushed"

    Write-Host ""
    Write-Host "Release tag pushed." -ForegroundColor Green
    Write-Host ""
    Write-Host "Next:"
    Write-Host "1. Go to GitHub Actions and confirm Release Desktop passed for $TagName."
    Write-Host "2. Go to GitHub Releases."
    Write-Host "3. Confirm DynastyTracker_$Version.zip is attached."
    Write-Host "4. Edit notes if needed."
    Write-Host "5. Publish the draft release."
}
catch {
    Write-Host ""
    Write-Host "Release failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ""

    if ($ReleaseState -eq "VersionFilesChanged") {
        Write-WarningLine "Version files were left changed."
        Write-WarningLine "To undo: git restore package.json package-lock.json"
    }
    elseif ($ReleaseState -eq "Committed") {
        Write-WarningLine "The version commit exists locally, but the tag was not created."
        Write-WarningLine "Inspect with: git log --oneline -1"
    }
    elseif ($ReleaseState -eq "Tagged") {
        Write-WarningLine "The version commit and local tag '$TagName' exist, but main was not pushed."
        Write-WarningLine "Inspect with: git log --oneline -1"
        Write-WarningLine "Inspect tag with: git tag --list $TagName"
    }
    elseif ($ReleaseState -eq "MainPushed") {
        Write-WarningLine "main was pushed, but the release tag push failed."
        Write-WarningLine "Retry with: git push origin $TagName"
    }

    exit 1
}
