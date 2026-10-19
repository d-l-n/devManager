# Iconos de devManager

Esta carpeta contiene los iconos de la aplicación extraídos de [Reicon](https://reicon.dev/).

## Iconos disponibles

- `logo.svg` - Logo principal de la aplicación
- `server.svg` - Servidores y gestión de puertos
- `play.svg` - Playwright y tests automatizados
- `code.svg` - Scripts y código
- `git-branch.svg` - Control de versiones Git
- `monitor.svg` - Monitor de recursos y procesos
- `bug.svg` - Reporte de errores y evidencias
- `folder.svg` - Proyectos y directorios
- `settings.svg` - Configuración

## Cómo usar los iconos

El módulo público es `frontend/src/icons.js` (no `icons/index.js`). Expone:

```javascript
import { icon, setIcon, hydrateIcons } from './icons.js';

// Crear un SVG
element.append(icon('play', { size: 16, label: 'Ejecutar' }));

// Reemplazar el contenido de un elemento
setIcon(target, 'stop');

// Hidratar todo lo que tenga data-icon
hydrateIcons();
```

```html
<!-- Declarativo: se hidrata con hydrateIcons() -->
<button data-icon="settings" aria-label="Configuración"></button>
```

Los glifos se importan del paquete npm `reicon`; sólo `logo.svg` se importa
localmente con `?raw`.

## Estilo de los iconos

Todos los iconos usan:
- `stroke="currentColor"` - Se adaptan al color del texto
- `stroke-width="1.5"` - Grosor consistente
- `width="24" height="24"` - Tamaño estándar (excepto logo que es 32x32)
- `fill="none"` - Solo contorno (estilo outline)

## Créditos

Iconos extraídos de [Reicon](https://reicon.dev/) - Biblioteca de iconos open source.