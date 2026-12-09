#!/usr/bin/env bash
# 阿里云 / 腾讯云 轻量服务器一键部署（Ubuntu 20.04+ / Debian 11+）
# 用法：sudo bash deploy-linux.sh /tmp/xueweibiao-site.zip
set -euo pipefail

ZIP="${1:-/tmp/xueweibiao-site.zip}"
ROOT="/var/www/xueweibiao"
CONF="/etc/nginx/sites-available/xueweibiao"

if [ "$(id -u)" -ne 0 ]; then
  echo "请用 sudo 运行：sudo bash deploy-linux.sh $ZIP"
  exit 1
fi
if [ ! -f "$ZIP" ]; then
  echo "找不到压缩包：$ZIP"
  exit 1
fi

echo "==> 安装 nginx / unzip"
apt-get update -y
DEBIAN_FRONTEND=noninteractive apt-get install -y nginx unzip

echo "==> 解压站点到 $ROOT"
rm -rf "$ROOT"
mkdir -p "$ROOT"
unzip -q -o "$ZIP" -d "$ROOT"

# 兼容压缩包内多一层目录的情况
if [ ! -f "$ROOT/index.html" ]; then
  INNER="$(find "$ROOT" -maxdepth 2 -name index.html -printf '%h\n' | head -n1)"
  if [ -n "$INNER" ] && [ "$INNER" != "$ROOT" ]; then
    shopt -s dotglob
    mv "$INNER"/* "$ROOT"/
    shopt -u dotglob
    rmdir "$INNER" 2>/dev/null || true
  fi
fi

echo "==> 写入 nginx 配置"
cat > "$CONF" <<'NGINX'
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    root /var/www/xueweibiao;
    index index.html;
    charset utf-8;

    types {
        model/gltf-binary glb;
    }

    gzip on;
    gzip_comp_level 5;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml model/gltf-binary;

    location / {
        try_files $uri $uri/ =404;
    }

    location ~* \.glb$ {
        default_type model/gltf-binary;
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header Access-Control-Allow-Origin "*";
    }

    location ~* \.(js|css|json)$ {
        add_header Cache-Control "public, max-age=3600";
    }
}
NGINX

# 关掉默认站点，避免冲突
rm -f /etc/nginx/sites-enabled/default
ln -sf "$CONF" /etc/nginx/sites-enabled/xueweibiao

nginx -t
systemctl enable nginx
systemctl reload nginx || systemctl restart nginx

# 放行本机防火墙（云厂商安全组仍需在控制台放行 80）
if command -v ufw >/dev/null 2>&1; then
  ufw allow 80/tcp || true
fi
if command -v firewall-cmd >/dev/null 2>&1; then
  firewall-cmd --permanent --add-service=http || true
  firewall-cmd --reload || true
fi

IP="$(curl -s --max-time 5 https://api.ipify.org || echo '<你的公网IP>')"
echo
echo "=============================================="
echo " 部署完成"
echo " 访问地址：http://$IP/"
echo " 若打不开：检查云控制台「安全组 / 防火墙」是否放行 TCP 80"
echo "=============================================="