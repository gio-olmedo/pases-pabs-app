/**
 * Envoltura de la View Transitions API del navegador.
 *
 * Se usa para animar el cambio entre vistas (las tres secciones del panel, y el
 * paso de formulario a confirmación en las páginas públicas).
 *
 * Es una mejora progresiva: donde la API no existe —Firefox y Safari viejos— el
 * cambio ocurre igual, sólo que instantáneo. También se respeta a quien pidió
 * menos animación en su sistema operativo.
 *
 * IMPORTANTE: `cambio` debe limitarse a mover estado, nunca a esperar la red.
 * Mientras corre la transición el navegador congela la pantalla con una captura,
 * así que un fetch dentro dejaría la interfaz trabada. Los datos se cargan antes.
 */
/**
 * Espera a que Alpine aplique el cambio al DOM, pero con un tope.
 *
 * El tope no es decorativo: el planificador de Alpine se apoya en
 * requestAnimationFrame, que NO dispara mientras la pestaña está en segundo
 * plano, así que `Alpine.nextTick()` se queda colgado indefinidamente. Sin este
 * límite, el callback de la transición nunca terminaría y el navegador dejaría
 * la pantalla congelada bajo la captura.
 *
 * En condiciones normales Alpine resuelve en microtareas, muy por debajo del
 * tope; sólo actúa como red de seguridad.
 */
function esperarDOM() {
    return Promise.race([
        window.Alpine ? Alpine.nextTick() : Promise.resolve(),
        new Promise(resolver => setTimeout(resolver, 100))
    ]);
}

window.conTransicion = async function (cambio) {
    const prefiereMenosMovimiento =
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Camino sin animación. Incluye la pestaña en segundo plano: el navegador
    // se saltaría la transición de todos modos, y así se evita el rodeo.
    if (!document.startViewTransition ||
        prefiereMenosMovimiento ||
        document.visibilityState === 'hidden') {
        cambio();
        await esperarDOM();
        return;
    }

    const transicion = document.startViewTransition(async () => {
        cambio();
        // El navegador toma la captura "nueva" en cuanto este callback termina.
        await esperarDOM();
    });

    // `ready` se rechaza cuando el navegador decide saltarse la animación: la
    // pestaña está en segundo plano, o el usuario cambió de vista otra vez a
    // media transición. No se usa su valor, pero hay que atender la promesa o
    // queda como "unhandled rejection" ensuciando la consola.
    transicion.ready.catch(() => { });

    try {
        await transicion.finished;
    } catch (err) {
        // Mismo caso: la transición se canceló. El cambio de vista ya se aplicó.
    }
};
