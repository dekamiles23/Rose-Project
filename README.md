# Rose Mod Manager Electron

Projeto independente em Electron, React e TypeScript. Os arquivos de assets são cópias integrais do projeto Python.

## Desenvolvimento

Instale Node.js e execute `npm install`. Depois execute `npm run dev` para compilar e abrir o aplicativo.

## Compilação

Execute `npm run build`. Para gerar o instalador Windows, execute `npm run dist`.

## Validação

Execute `npm test` para os testes dos serviços em uma pasta temporária. A comparação visual com o PySide6 exige abrir ambos os aplicativos em condições equivalentes.

Os dados do aplicativo usam a pasta RoseModManager em LOCALAPPDATA, seguindo a localização original. Faça uma cópia dos dados existentes antes de testar operações com uma biblioteca real.

A reprodução visual ainda requer validação em execução. Os ícones de navegação referenciados pelo Python não estavam presentes no backup.
