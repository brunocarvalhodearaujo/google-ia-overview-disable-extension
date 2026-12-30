# Gera os pacotes da extensão a partir dos arquivos-fonte.
#
# Uso:
#   make            ícones + zip do Chrome + projeto Xcode do Safari (se houver Xcode)
#   make icons      regenera os ícones PNG em icons/
#   make chrome     gera dist/<nome>-chrome-<versão>.zip
#   make safari     empacota para Safari no macOS via xcrun (requer macOS + Xcode)
#   make safari-ios empacota para Safari no iOS via xcrun (requer macOS + Xcode)
#   make clean      remove dist/, build/ e ícones gerados
#
# A versão vem de manifest.json.

NAME    := google-ia-overview-blocker
VERSION := $(shell python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
DIST    := dist
BUILD   := build
FILES   := manifest.json src/index.js icons LICENSE README.md
ZIP     := $(DIST)/$(NAME)-chrome-$(VERSION).zip
# Team de desenvolvimento usado para assinar app e extensão (veja: security find-identity -v -p codesigning)
DEV_TEAM ?= 94RZTWNLX8

.PHONY: all icons chrome safari safari-ios safari-src check-xcrun clean

all: icons chrome
	@if command -v xcrun >/dev/null 2>&1; then \
		$(MAKE) safari </dev/null || echo "Aviso: empacotamento Safari falhou (requer macOS + Xcode completos)."; \
	fi

icons:
	python3 tools/generate_icons.py

chrome: $(ZIP)

$(ZIP): $(FILES)
	@mkdir -p $(DIST)
	rm -f $@
	zip -qr "$@" $(FILES)
	@echo "Pacote Chrome criado: $@"

check-xcrun:
	@if ! command -v xcrun >/dev/null 2>&1; then \
		echo "xcrun não encontrado. Instale o Xcode (ou xcode-select --install) e tente de novo."; \
		exit 1; \
	fi;

# Staging: o empacotador copia TODOS os arquivos do diretório de origem, então
# montamos apenas o que a extensão realmente precisa.
safari-src: icons
	@rm -rf $(BUILD)/safari-src
	@mkdir -p $(BUILD)/safari-src/src
	@cp manifest.json $(BUILD)/safari-src/manifest.json
	@cp src/index.js $(BUILD)/safari-src/src/index.js
	@cp -R icons $(BUILD)/safari-src/icons

# Injeta DEVELOPMENT_TEAM nos dois targets do projeto gerado; sem isso a
# extensão é assinada ad-hoc e o build falha em ValidateEmbeddedBinary (o
# certificado da extensão precisa ser o mesmo do app pai).
define fix-signing
	@perl -0777 -pi -e 's/("CODE_SIGN_STYLE": "Automatic",\n\s*)/$$1"DEVELOPMENT_TEAM": "'$(DEV_TEAM)'",\n/g' \
		"$(1)/$(NAME).xcodeproj/project.xcproj"
endef

safari: check-xcrun safari-src
	@mkdir -p $(BUILD)
	@# O empacotador aborta se o destino já existir; remova-o para regenerar.
	rm -rf $(BUILD)/safari
	xcrun safari-web-extension-packager \
		--macos-only \
		--app-name "$(NAME)" \
		--bundle-identifier "com.brunocarvalhodearaujo.$(NAME)" \
		--swift \
		--project-location $(BUILD)/safari \
		--copy-resources \
		--no-open \
		--no-prompt \
		$(BUILD)/safari-src </dev/null
	$(call fix-signing,$(BUILD)/safari/$(NAME))
	@echo "Projeto Xcode gerado em $(BUILD)/safari (macOS)."
	@echo "Depois: abra o projeto no Xcode e clique em Run; no Safari, habilite em Ajustes > Extensões."

safari-ios: check-xcrun safari-src
	@mkdir -p $(BUILD)
	@# O empacotador aborta se o destino já existir; remova-o para regenerar.
	rm -rf $(BUILD)/safari-ios
	xcrun safari-web-extension-packager \
		--ios-only \
		--app-name "$(NAME)" \
		--bundle-identifier "com.brunocarvalhodearaujo.$(NAME)" \
		--swift \
		--project-location $(BUILD)/safari-ios \
		--copy-resources \
		--no-open \
		--no-prompt \
		$(BUILD)/safari-src </dev/null
	$(call fix-signing,$(BUILD)/safari-ios/$(NAME))
	@echo "Projeto Xcode gerado em $(BUILD)/safari-ios (iOS)."
	@echo "Depois: abra o projeto no Xcode, selecione um iPhone e clique em Run; no iOS,"
	@echo "habilite a extensão em Ajustes > Safari > Extensões."

clean:
	rm -rf $(DIST) $(BUILD) icons
