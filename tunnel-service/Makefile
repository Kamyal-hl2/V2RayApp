# Makefile for tunnel-service cross-compilation to webOS ARM64
#
# Usage:
#   make              build ARM64 binary (default)
#   make build-linux  build for local testing (amd64)
#   make clean        remove build artifacts
#
# Note: xray-core binary is NOT included. Download manually:
#   wget https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-arm64-v8a.zip
#   unzip -d xray-core Xray-linux-arm64-v8a.zip && chmod +x xray-core/xray

TARGET   ?= tunnel-service
GO       ?= go

ARM64_CC  ?= aarch64-linux-gnu-gcc
ARM64_CXX ?= aarch64-linux-gnu-g++

# webOS SDK NDK path (if installed)
WEBOS_NDK ?= /opt/webos-sdk-x86_64/1.0.g

.PHONY: all build-webos build-linux clean dist

all: build-webos

# Cross-compile for webOS (LG webOS TV, ARM Cortex-A series)
build-webos:
	@echo "Building for webOS ARM64..."
	GOOS=linux GOARCH=arm64 CGO_ENABLED=0 \
		$(GO) build -ldflags="-s -w" -o $(TARGET)-arm64 main.go
	@echo "  -> $(TARGET)-arm64"
	@file $(TARGET)-arm64

# Local linux build for testing
build-linux:
	@echo "Building for local linux..."
	CGO_ENABLED=0 $(GO) build -ldflags="-s -w" -o $(TARGET) main.go
	@echo "  -> $(TARGET)"
	@file $(TARGET)

clean:
	rm -f $(TARGET) $(TARGET)-arm64

# Prepare files for IPK packaging
dist: build-webos
	mkdir -p dist/tunnel-service
	cp $(TARGET)-arm64 dist/tunnel-service/
	cp ../services.json dist/
	@echo "Contents ready in dist/. Now run ares-package from project root."
