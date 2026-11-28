import { posix } from 'node:path';
import ts from 'typescript';

/**
 * The dependency rules of the project. File paths are relative to `src/` and use
 * forward slashes.
 */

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

/** Every module specifier a file depends on, type-only imports included. */
export function importsOf(source: string): string[] {
  return ts
    .preProcessFile(source, true, true)
    .importedFiles.map((file) => file.fileName);
}

function checkImport(file: string, specifier: string): string | undefined {
  const from = locate(file);
  const relative = specifier.startsWith('.');
  const targetPath = relative
    ? posix.join(posix.dirname(file), specifier)
    : undefined;
  const to = targetPath ? locate(targetPath) : undefined;
  const sameModule = to?.module !== undefined && to.module === from.module;

  // Inner layers are pure TypeScript: an allow list, so that no framework,
  // library, or Node API can slip in.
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
  if (from.layer === 'presentation' && to.layer === 'infrastructure') {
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
  return importsOf(source).flatMap((specifier) => {
    const reason = checkImport(file, specifier);
    return reason ? [`src/${file} imports "${specifier}": ${reason}`] : [];
  });
}
