import { posix } from 'node:path';
import ts from 'typescript';

/** Paths are relative to `src/`, with forward slashes. */

type Layer =
  'kernel' | 'domain' | 'application' | 'infrastructure' | 'presentation';

interface Location {
  module?: string;
  layer?: Layer;
  area: 'modules' | 'shared' | 'config' | 'infrastructure' | 'root';
}

const MODULE_LAYERS = [
  'domain',
  'application',
  'infrastructure',
  'presentation',
] as const;

function locate(path: string): Location {
  const [first, second, third] = path.split('/');
  if (first === 'modules') {
    return {
      area: 'modules',
      module: second,
      layer: MODULE_LAYERS.find((layer) => layer === third),
    };
  }
  if (first === 'shared') {
    return {
      area: 'shared',
      layer: second === 'kernel' ? 'kernel' : undefined,
    };
  }
  if (first === 'config' || first === 'infrastructure') return { area: first };
  return { area: 'root' };
}

function importsOf(source: string): string[] {
  return ts
    .preProcessFile(source, true, true)
    .importedFiles.map((file) => file.fileName);
}

const FLAT_MODULES = ['health'];

const STORAGE_PACKAGES = /^(typeorm|@nestjs\/typeorm|pg|ioredis)(\/|$)/;

// A file outside the four layers would escape every rule below.
function checkPlacement(file: string): string | undefined {
  const { area, module, layer } = locate(file);
  if (area !== 'modules' || layer || FLAT_MODULES.includes(module!)) {
    return undefined;
  }
  const isModuleRootFile = /^modules\/[^/]+\/(index|[^/]+\.module)\.ts$/;
  return isModuleRootFile.test(file)
    ? undefined
    : `module files belong in ${MODULE_LAYERS.join(', ')}`;
}

function checkImport(file: string, specifier: string): string | undefined {
  const from = locate(file);
  const relative = specifier.startsWith('.');
  const targetPath = relative
    ? posix.join(posix.dirname(file), specifier)
    : undefined;
  const to = targetPath ? locate(targetPath) : undefined;
  const sameModule = to?.module !== undefined && to.module === from.module;

  // Inner layers use an allow list: no packages or Node APIs.
  if (from.layer === 'kernel') {
    return to?.layer === 'kernel'
      ? undefined
      : 'shared/kernel may only import shared/kernel';
  }
  if (from.layer === 'domain') {
    return to?.layer === 'kernel' || (sameModule && to.layer === 'domain')
      ? undefined
      : 'domain may only import its own domain and shared/kernel';
  }
  if (from.layer === 'application' && from.area === 'modules') {
    return to?.layer === 'kernel' ||
      (sameModule && (to.layer === 'domain' || to.layer === 'application'))
      ? undefined
      : 'application may only import its own domain and application, and shared/kernel';
  }

  if (!targetPath || !to) {
    if (from.layer === 'presentation' && STORAGE_PACKAGES.test(specifier)) {
      return 'presentation must not access storage directly';
    }
    return specifier.startsWith('src/')
      ? 'use relative imports: path aliases are not configured'
      : undefined;
  }

  if (to.area === 'modules' && to.module !== from.module) {
    if (from.area !== 'modules' && from.area !== 'root') {
      return `${from.area} must not depend on feature modules`;
    }
    const publicApi = [`modules/${to.module}`, `modules/${to.module}/index`];
    return publicApi.includes(targetPath)
      ? undefined
      : `other modules are only reachable through modules/${to.module}/index.ts`;
  }

  if (from.area === 'shared' && to.area === 'infrastructure') {
    return 'shared must not depend on infrastructure';
  }
  if (
    from.layer === 'presentation' &&
    (to.layer === 'infrastructure' || to.area === 'infrastructure')
  ) {
    return 'presentation must not import infrastructure';
  }
  if (
    from.area === 'modules' &&
    from.layer === 'infrastructure' &&
    to.layer === 'presentation'
  ) {
    return 'infrastructure must not import presentation';
  }
  return undefined;
}

export function findViolations(file: string, source: string): string[] {
  const misplaced = checkPlacement(file);
  const imports = importsOf(source).flatMap((specifier) => {
    const reason = checkImport(file, specifier);
    return reason ? [`src/${file} imports "${specifier}": ${reason}`] : [];
  });
  return misplaced ? [`src/${file}: ${misplaced}`, ...imports] : imports;
}
