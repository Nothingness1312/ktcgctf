import '@fontsource-variable/bricolage-grotesque/index.css'
import '@fontsource-variable/martian-mono/index.css'
import './app.css'
import { mount } from 'svelte'
import App from './App.svelte'

mount(App, { target: document.getElementById('app') })
