// JavaScript formatting with Prettier, for the Canvas2D tab, in a chunk of its own that loads on first use.
import * as babel from 'prettier/plugins/babel';
import * as estree from 'prettier/plugins/estree';
import { format } from 'prettier/standalone';

export function formatJavaScript(code: string): Promise<string> {
  return format(code, {
    parser: "babel", plugins: [babel, estree],
    tabWidth: 4, printWidth: 120, singleQuote: true, trailingComma: "all", semi: true,
  });
}
