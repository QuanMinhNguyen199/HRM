#!/usr/bin/env bash
# Build bản giả lập (chỉ dữ liệu minh họa) rồi đẩy RIÊNG thư mục build lên nhánh gh-pages của một repo GitHub.
# Mã nguồn không bị đẩy lên. Mỗi lần chạy ghi đè toàn bộ nhánh gh-pages.
#
# Cách dùng (chạy trong Git Bash, từ thư mục frontend):
#   scripts/deploy-pages.sh https://github.com/<user>/<repo>.git
#   scripts/deploy-pages.sh git@github.com:<user>/<repo>.git /duong-dan-khac/   # tự chọn base
#
# Sau lần đầu: Settings → Pages → Build and deployment → Deploy from a branch → gh-pages / (root).
set -euo pipefail

REMOTE="${1:?Cách dùng: scripts/deploy-pages.sh <url-repo-github> [/base/]}"
REPO_NAME="$(basename "$REMOTE" .git)"
OWNER="$(printf '%s' "$REMOTE" | sed -E 's#.*github\.com[:/]([^/]+)/.*#\1#' | tr '[:upper:]' '[:lower:]')"

if [[ -n "${2:-}" ]]; then BASE="$2"
elif [[ "$REPO_NAME" == *.github.io ]]; then BASE="/"
else BASE="/$REPO_NAME/"
fi

cd "$(dirname "$0")/.."
echo "Build với PAGES_BASE=$BASE"
# MSYS_NO_PATHCONV: không cho Git Bash đổi "/repo/" thành đường dẫn Windows.
MSYS_NO_PATHCONV=1 PAGES_BASE="$BASE" npm run build:pages

cd dist-pages
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="${GIT_AUTHOR_NAME:-deploy}" -c user.email="${GIT_AUTHOR_EMAIL:-deploy@localhost}" \
  commit -q -m "Bản giả lập THG Nội bộ $(date +%Y-%m-%d)"
git push -f "$REMOTE" gh-pages
rm -rf .git

echo
echo "Đã đẩy lên nhánh gh-pages."
echo "Khung điện thoại: https://${OWNER}.github.io${BASE}m/"
echo "App:              https://${OWNER}.github.io${BASE}"
