# syntax=docker/dockerfile:1@sha256:572cebbc2b15e6f84c077742952674889cb63cd5e9b80abdffcbe587b6f19183
# Vender Base: source-independent dependency runtime for Odoo Community 20.0 (amd64).
# Build targets:
#   --target runtime  Production-oriented runtime (default; no watchdog, npm, pip, gnupg, or browser)
#   --target dev      Development runtime (adds python3-watchdog for native --dev=reload)

FROM ubuntu:24.04@sha256:78d4744ead1f5b19b04d0df558ab182a5300903900755e515b2ca4d10eb2044d AS base
ARG DEBIAN_FRONTEND=noninteractive
ARG UBUNTU_SNAPSHOT=20261213T000000Z

RUN groupadd --gid 101 odoo \
    && useradd --system --uid 100 --gid 101 --create-home --home-dir /var/lib/odoo --shell /usr/sbin/nologin odoo

# Bootstrap CA certificates via signed Ubuntu noble release, then switch to pinned Ubuntu APT snapshot.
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
    printf 'Types: deb\nURIs: http://archive.ubuntu.com/ubuntu\nSuites: noble noble-updates\nComponents: main universe\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\nSnapshot: %s\n\nTypes: deb\nURIs: http://security.ubuntu.com/ubuntu\nSuites: noble-security\nComponents: main universe\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\nSnapshot: %s\n' "$UBUNTU_SNAPSHOT" "$UBUNTU_SNAPSHOT" > /etc/apt/sources.list.d/ubuntu.sources; \
    apt-get -o APT::Update::Error-Mode=any update

# Build locked rtlcss in an isolated stage so npm and its build tree never enter the runtime image.
FROM base AS rtl-builder
RUN --mount=type=cache,id=vender-base-noble-archives,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=vender-base-noble-lists,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    apt-get -o APT::Update::Error-Mode=any update; \
    apt-get install -y --no-install-recommends nodejs npm
WORKDIR /opt/vender-runtime/rtl
COPY vender/runtime/package.json vender/runtime/package-lock.json ./
RUN --mount=type=cache,id=vender-base-npm,target=/root/.npm,sharing=locked \
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund

# Production-oriented runtime: no Odoo source, no npm, no pip, no gnupg, no watchdog, no browser.
FROM base AS runtime
ARG UBUNTU_SNAPSHOT=20261213T000000Z
ARG PGDG_SUITE=noble-pgdg
ARG PGDG_URI=https://apt.postgresql.org/pub/repos/apt
ARG PG_CLIENT_VERSION=17.12-1.pgdg24.04+1
ARG PG_COMMON_VERSION=297.pgdg24.04+1
ARG LIBPQ_VERSION=19.0-2.pgdg24.04+1

# Resolve Odoo's official Debian dependency list (primary Noble alternatives, replacing generic PG client).
COPY setup/debinstall.sh /tmp/odoo-deps/setup/debinstall.sh
COPY debian/control /tmp/odoo-deps/debian/control
RUN --mount=type=cache,id=vender-base-noble-archives,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=vender-base-noble-lists,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    deps="$(sh /tmp/odoo-deps/setup/debinstall.sh -l | tr ' ' '\n' | sed 's/|.*//' | grep -vx postgresql-client | sort -u | xargs)"; \
    apt-get -o APT::Update::Error-Mode=any update; \
    apt-get upgrade -y --no-install-recommends; \
    apt-get install -y --no-install-recommends $deps \
      curl python3 python3-ldap python3-serial python3-usb \
      python3-phonenumbers python3-markdown2 python3-odf python3-pdfminer python3-slugify \
      fonts-noto-core fonts-noto-cjk nodejs xz-utils; \
    rm -rf /tmp/odoo-deps

# Official PGDG signing key (fingerprint B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8), verified by SHA-256.
COPY --chmod=644 vender/runtime/pgdg.asc /usr/share/keyrings/vender-pgdg.asc
RUN --mount=type=cache,id=vender-base-noble-archives,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=vender-base-noble-lists,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    echo '0144068502a1eddd2a0280ede10ef607d1ec592ce819940991203941564e8e76  /usr/share/keyrings/vender-pgdg.asc' | sha256sum -c -; \
    printf 'deb [signed-by=/usr/share/keyrings/vender-pgdg.asc] %s %s main\n' "$PGDG_URI" "$PGDG_SUITE" > /etc/apt/sources.list.d/pgdg.list; \
    apt-get -o APT::Update::Error-Mode=any update; \
    apt-get install -y --no-install-recommends \
      "postgresql-client-17=$PG_CLIENT_VERSION" \
      "postgresql-client-common=$PG_COMMON_VERSION" \
      "libpq5=$LIBPQ_VERSION"; \
    pg_dump --version | grep -E 'PostgreSQL\) 17\.'; \
    psql --version | grep -E 'PostgreSQL\) 17\.'

# Copy locked rtlcss runtime from rtl-builder.
COPY --from=rtl-builder /opt/vender-runtime/rtl /opt/vender-runtime/rtl
RUN ln -s /opt/vender-runtime/rtl/node_modules/.bin/rtlcss /usr/local/bin/rtlcss \
    && rtlcss --version

# Patched-Qt wkhtmltox supplied via local verified external build context (never committed to Git).
RUN --mount=type=bind,from=report_package,source=wkhtmltox_0.12.6.1-3.jammy_amd64.deb,target=/tmp/wkhtmltox.deb,readonly \
    --mount=type=cache,id=vender-base-noble-archives,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=vender-base-noble-lists,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    echo '4f723b2691ad8638a9df960e0421d346d7315083e3583a334f33362280ddba15  /tmp/wkhtmltox.deb' | sha256sum -c -; \
    apt-get -o APT::Update::Error-Mode=any update; \
    apt-get install -y --no-install-recommends /tmp/wkhtmltox.deb; \
    wkhtmltopdf --version | grep 'with patched qt'

# Record reproducible package inventories using standard OS/Python tooling (no pip needed).
RUN set -eu; \
    mkdir -p /usr/share/vender-runtime /opt/odoo /etc/odoo; \
    dpkg-query -W -f='${binary:Package}\t${Version}\t${Architecture}\n' > /usr/share/vender-runtime/dpkg.tsv; \
    dpkg-query -W -f='${source:Package}\t${source:Version}\n' | sort -u > /usr/share/vender-runtime/dpkg-source.tsv; \
    python3 -c 'import importlib.metadata as im, json; rows = sorted({((d.metadata["Name"] or ""), (d.version or "")) for d in im.distributions() if d.metadata["Name"]}, key=lambda x: x[0].lower()); print(json.dumps([{"name": n, "version": v} for n, v in rows], indent=2))' > /usr/share/vender-runtime/python.json; \
    cp /opt/vender-runtime/rtl/package-lock.json /usr/share/vender-runtime/rtl-package-lock.json; \
    printf '[options]\naddons_path = /opt/odoo/addons\ndata_dir = /var/lib/odoo\nskip_auto_install = True\nlist_db = False\n' > /etc/odoo/odoo.conf

COPY --chmod=755 vender/runtime/entrypoint.sh /usr/local/bin/vender-runtime
ENV LANG=C.UTF-8 PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/opt/odoo ODOO_RC=/etc/odoo/odoo.conf
LABEL org.opencontainers.image.title="Vender Base Runtime" \
      org.vender.runtime.target="runtime" \
      org.vender.runtime.odoo.series="20.0" \
      org.vender.runtime.ubuntu.snapshot="${UBUNTU_SNAPSHOT}"
USER 100:101
WORKDIR /var/lib/odoo
EXPOSE 8069 8072
ENTRYPOINT ["/usr/local/bin/vender-runtime"]
CMD ["-c", "/etc/odoo/odoo.conf"]

# Development runtime: adds watchdog for native `odoo-bin --dev=reload` without polluting production.
FROM runtime AS dev
USER 0:0
RUN --mount=type=cache,id=vender-base-noble-archives,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,id=vender-base-noble-lists,target=/var/lib/apt/lists,sharing=locked \
    set -eu; \
    apt-get -o APT::Update::Error-Mode=any update; \
    apt-get install -y --no-install-recommends python3-watchdog; \
    dpkg-query -W -f='${binary:Package}\t${Version}\t${Architecture}\n' > /usr/share/vender-runtime/dpkg.tsv; \
    dpkg-query -W -f='${source:Package}\t${source:Version}\n' | sort -u > /usr/share/vender-runtime/dpkg-source.tsv; \
    python3 -c 'import importlib.metadata as im, json; rows = sorted({((d.metadata["Name"] or ""), (d.version or "")) for d in im.distributions() if d.metadata["Name"]}, key=lambda x: x[0].lower()); print(json.dumps([{"name": n, "version": v} for n, v in rows], indent=2))' > /usr/share/vender-runtime/python.json
LABEL org.opencontainers.image.title="Vender Base Development Runtime" \
      org.vender.runtime.target="dev"
USER 100:101
