// La page trouve « three » grâce à son importmap ; Node a besoin de la même indication.
import { registerHooks } from 'node:module';

const three = new URL('../ui/lib/three.module.js', import.meta.url).href;
registerHooks({ resolve: (nom, contexte, suite) => (nom === 'three' ? { url: three, shortCircuit: true } : suite(nom, contexte)) });
