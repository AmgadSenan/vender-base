# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183
# Vender Base: dependency-only runtime. Odoo source is mounted at execution.
# Ubuntu official base, amd64; update the pinned base and snapshot deliberately.
FROM ubuntu:24.04@sha256:78d4744ead1f5b19b04d0df558ab182a5300903900755e515b2ca4d10eb2044d AS dependencies
ARG DEBIAN_FRONTEND=noninteractive
ARG UBUNTU_SNAPSHOT=20261213T000000Z
ARG PGDG_SUITE=noble-pgdg
ARG PGDG_URI=https://apt.postgresql.org/pub/repos/apt
ARG PG_CLIENT_VERSION=17.12-1.pgdg24.04+1
ARG PG_COMMON_VERSION=297.pgdg24.04+1
ARG LIBPQ_VERSION=19.0-2.pgdg24.04+1
RUN groupadd --gid 101 odoo \
    && useradd --system --uid 100 --gid 101 --create-home --home-dir /var/lib/odoo --shell /usr/sbin/nologin odoo

# Bootstrap CA certificates via the signed, immutable Ubuntu noble release.
# Then use the native APT snapshot option for the versioned Ubuntu inputs.
RUN --mount=type=cache,id=vender-base-noble-archives,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=vender-base-noble-lists,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    rm -f /etc/apt/apt.conf.d/docker-clean; \
    mv /etc/apt/sources.list.d/ubuntu.sources /tmp/ubuntu.sources; \
    printf 'deb [signed-by=/usr/share/keyrings/ubuntu-archive-keyring.gpg] http://archive.ubuntu.com/ubuntu noble main\n' > /etc/apt/sources.list; \
    apt-get -o APT::Update::Error-Mode=any update; \
    apt-get install -y --no-install-recommends ca-certificates; \
    rm /etc/apt/sources.list; \
    mv /tmp/ubuntu.sources /etc/apt/sources.list.d/ubuntu.sources; \
    printf "Types: deb\nURIs: http://archive.ubuntu.com/ubuntu\nSuites: noble noble-updates\nComponents: main universe\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\nSnapshot: %s\n\nTypes: deb\nURIs: http://security.ubuntu.com/ubuntu\nSuites: noble-security\nComponents: main universe\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\nSnapshot: %s\n" "$UBUNTU_SNAPSHOT" "$UBUNTU_SNAPSHOT" > /etc/apt/sources.list.d/ubuntu.sources; \
    apt-get -o APT::Update::Error-Mode=any update

# Only native packaging inputs from the Odoo source are used during build.
COPY setup/debinstall.sh /tmp/odoo-deps/setup/debinstall.sh
COPY debian/control /tmp/odoo-deps/debian/control
RUN --mount=type=cache,id=vender-base-noble-archives,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=vender-base-noble-lists,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    deps="$(sh /tmp/odoo-deps/setup/debinstall.sh -l)"; \
    deps="$(printf '%s\n' "$deps" | tr ' ' '\n' | grep -vx postgresql-client | xargs)"; \
    apt-get -o APT::Update::Error-Mode=any update; \
    apt-get upgrade -y --no-install-recommends; \
    apt-get install -y --no-install-recommends $deps \
      ca-certificates curl gnupg python3 python3-ldap python3-serial python3-usb \
      python3-phonenumbers python3-watchdog python3-pip python3-setuptools \
      python3-odf python3-pdfminer python3-slugify python3-xlwt \
      fonts-noto-core fonts-noto-cjk nodejs npm node-less xz-utils; \
    rm -rf /tmp/odoo-deps

# Official PGDG signing key, verified against its published fingerprint.
COPY --chmod=644 vender/runtime/pgdg.asc /usr/share/keyrings/vender-pgdg.asc
RUN --mount=type=cache,id=vender-base-noble-archives,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=vender-base-noble-lists,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    test "$(gpg --batch --show-keys --with-colons /usr/share/keyrings/vender-pgdg.asc | awk -F: '$1=="fpr"{print $10;exit}')" = B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8; \
    printf 'deb [signed-by=/usr/share/keyrings/vender-pgdg.asc] %s %s main\n' "$PGDG_URI" "$PGDG_SUITE" > /etc/apt/sources.list.d/pgdg.list; \
    apt-get -o APT::Update::Error-Mode=any update; \
    apt-get install -y --no-install-recommends "postgresql-client-17=$PG_CLIENT_VERSION" "postgresql-client-common=$PG_COMMON_VERSION" "libpq5=$LIBPQ_VERSION"; \
    pg_dump --version | grep -E 'PostgreSQL\) 17\.'

# Pin the rtlcss dependency graph via the standard npm lockfile.
WORKDIR /opt/vender-runtime/rtl
COPY vender/runtime/package.json vender/runtime/package-lock.json ./
RUN --mount=type=cache,id=vender-base-npm,target=/root/.npm,sharing=locked \
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
    && ln -s /opt/vender-runtime/rtl/node_modules/.bin/rtlcss /usr/local/bin/rtlcss

FROM dependencies AS runtime
# The local external build context must contain the complete upstream release.
# Verified against the upstream Odoo Dockerfile SHA-1; pin the verified SHA-256.
RUN --mount=type=bind,from=report_package,source=wkhtmltox_0.12.6.1-3.jammy_amd64.deb,target=/tmp/wkhtmltox.deb,readonly \
    --mount=type=cache,id=vender-base-noble-archives,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=vender-base-noble-lists,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    echo '4f723b2691ad8638a9df960e0421d346d7315083e3583a334f33362280ddba15  /tmp/wkhtmltox.deb' | sha256sum -c -; \
    apt-get -o APT::Update::Error-Mode=any update; \
    apt-get install -y --no-install-recommends /tmp/wkhtmltox.deb; \
    apt-mark manual nodejs; \
    apt-get purge -y --auto-remove npm; \
    wkhtmltopdf --version | grep 'with patched qt'; \
    rtlcss --version; \
    rm -rf /root/.gnupg; \
    mkdir -p /usr/share/vender-runtime; \
    dpkg-query -W -f='${binary:Package}\t${Version}\t${Architecture}\n' > /usr/share/vender-runtime/dpkg.tsv; \
    dpkg-query -W -f='${source:Package}\t${source:Version}\n' | sort -u > /usr/share/vender-runtime/dpkg-source.tsv; \
    python3 -m pip list --format=json > /usr/share/vender-runtime/python.json
# Stable UID/GID match the existing development filestore ownership.
RUN set -eu; \
    mkdir -p /opt/odoo /etc/odoo; \
    printf '[options]\naddons_path = /opt/odoo/addons\ndata_dir = /var/lib/odoo\nlist_db = False\n' > /etc/odoo/odoo.conf
COPY --chmod=755 vender/runtime/entrypoint.sh /usr/local/bin/vender-runtime
ENV LANG=C.UTF-8 PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/opt/odoo ODOO_RC=/etc/odoo/odoo.conf
LABEL org.opencontainers.image.title="Vender Base Runtime" org.vender.runtime.odoo.series="20.0" org.vender.runtime.ubuntu.snapshot="${UBUNTU_SNAPSHOT}"
USER 100:101
WORKDIR /var/lib/odoo
EXPOSE 8069 8072
ENTRYPOINT ["/usr/local/bin/vender-runtime"]
CMD ["-c", "/etc/odoo/odoo.conf"]
