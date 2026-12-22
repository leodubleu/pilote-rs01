// L'interface est copiée dans le programme : la moindre modification de `ui` doit le refaire.
fn main() {
    println!("cargo:rerun-if-changed=ui");
}
