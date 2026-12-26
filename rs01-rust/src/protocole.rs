//! Messages Bluetooth de la CaDA RS.01 (C51094W), relevés entre l'appli iPhone et la voiture.
//!
//! ```text
//! appel      A5 0E 07 83 | 00 00 00                  | 00       | 5C
//! commande   7D 0E 07 83 | adresse de la voiture (3) | commande | 72
//! ```
//!
//! La voiture ignore tout tant qu'elle n'a pas reçu l'appel. Elle répond ensuite à chaque
//! message ; son silence signale une liaison perdue. Commande : 4 bits de vitesse, 4 bits de
//! direction. Bit fort à 1 : avant ou gauche. Les 3 autres bits : la force, de 0 à 7.
//!
//! La couche radio (en-tête, contrôle, blanchiment) vient de BrickController2, licence MIT.

/// Vitesse et angle maximaux : la voiture ne connaît que 7 crans de chaque côté.
pub const CRANS: i8 = 7;
/// Octets émis avant les nôtres dans une annonce Apple.
const DECALAGE: usize = 13;
/// En-tête, message et contrôle.
pub const TAILLE_TRAME: usize = 19;
const TAILLE_MAX: usize = 15 + TAILLE_TRAME;
const ENTETE: [u8; 3] = [0x71, 0x0F, 0x55];
const GRAINE: [u8; 5] = [0xC6, 0xC5, 0xC4, 0xC3, 0xC2];

pub type Message = [u8; 9];
pub const APPEL: Message = [0xA5, 0x0E, 0x07, 0x83, 0, 0, 0, 0, 0x5C];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Adresse(pub [u8; 3]);

impl std::fmt::Display for Adresse {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        let [a, b, c] = self.0;
        write!(f, "CaDA {a:02x}-{b:02x}-{c:02x}")
    }
}

/// `vitesse` : -7 (arrière) à 7 (avant). `direction` : -7 (gauche) à 7 (droite).
pub fn commande(adresse: Adresse, vitesse: i8, direction: i8) -> Message {
    let [a, b, c] = adresse.0;
    let force = |v: i8| v.unsigned_abs().min(CRANS as u8);
    let v = force(vitesse) | if vitesse > 0 { 8 } else { 0 };
    let d = force(direction) | if direction <= 0 { 8 } else { 0 };
    [0x7D, 0x0E, 0x07, 0x83, a, b, c, v << 4 | d, 0x72]
}

/// Voiture qui répond, d'après les données « fabricant » reçues.
pub fn reponse(donnees: &[u8]) -> Option<Adresse> {
    match donnees {
        [0xF0, 0xFF, 0x5C, 0x0E, 0x07, 0x83, a, b, c, 0x0E, 0xA5]
        | [0xF0, 0xFF, 0x72, 0x0E, 0x07, 0x83, a, b, c, 0x0E, 0x7D]
            if [*a, *b, *c] != [0; 3] =>
        {
            Some(Adresse([*a, *b, *c]))
        }
        _ => None,
    }
}

/// Vrai pour l'annonce d'une CaDA plus ancienne, d'après BrickController2 : on ne sait pas la piloter.
pub fn autre_generation(donnees: &[u8]) -> bool {
    matches!(donnees, [0xF0, 0xFF, 0x75, ..] if donnees.len() == 18) || matches!(donnees, [0xAA, 0x11, 0x11, ..] if donnees.len() == 16)
}

fn blanchir(tampon: &mut [u8], cle: u8) {
    let mut c = [1, cle >> 5 & 1, cle >> 4 & 1, cle >> 3 & 1, cle >> 2 & 1, cle >> 1 & 1, cle & 1];
    for octet in tampon {
        for bit in 0..8 {
            c = [c[6], c[0], c[1], c[2], c[3] ^ c[6], c[4], c[5]];
            *octet ^= c[0] << bit;
        }
    }
}

fn controle(donnees: &[u8]) -> u16 {
    let mut r = 0xFFFF_u16;
    for o in GRAINE.into_iter().chain(donnees.iter().map(|b| b.reverse_bits())) {
        r ^= (o as u16) << 8;
        for _ in 0..8 {
            r = if r & 0x8000 != 0 { r << 1 ^ 0x1021 } else { r << 1 };
        }
    }
    !r.reverse_bits()
}

/// Les octets à diffuser quand `D` octets partent avant eux : le blanchiment dépend de leur place.
pub fn trame_a<const D: usize>(message: &Message) -> [u8; TAILLE_TRAME] {
    let mut tampon = [0_u8; TAILLE_MAX];
    let t = &mut tampon[..D + TAILLE_TRAME];
    for (i, o) in ENTETE.into_iter().chain(GRAINE).enumerate() {
        t[D + i] = o.reverse_bits();
    }
    t[D + 8..D + 17].copy_from_slice(message);
    t[D + 17..].copy_from_slice(&controle(message).to_le_bytes());
    blanchir(&mut t[D + 3..], 0x3F);
    blanchir(t, 0x25);
    let mut sortie = [0; TAILLE_TRAME];
    sortie.copy_from_slice(&t[D..]);
    sortie
}

/// Les 26 octets à diffuser depuis un Mac, en 13 identifiants de service de 16 bits.
pub fn trame(message: &Message) -> [u8; 26] {
    let mut sortie = [0; 26];
    sortie[..19].copy_from_slice(&trame_a::<DECALAGE>(message));
    for (i, o) in sortie[19..].iter_mut().enumerate() {
        *o = 0x13 + i as u8;
    }
    sortie
}

/// Vrai si ces octets sont ceux d'un téléphone en train de piloter.
pub fn vient_du_telephone(octets: &[u8]) -> bool {
    let Some(debut) = octets.get(..19) else { return false };
    let mut t = [0_u8; DECALAGE + 19];
    t[DECALAGE..].copy_from_slice(debut);
    blanchir(&mut t, 0x25);
    blanchir(&mut t[DECALAGE + 3..], 0x3F);
    let mut m = [0; 9];
    m.copy_from_slice(&t[DECALAGE + 8..DECALAGE + 17]);
    trame(&m)[..19] == *debut
}

#[cfg(test)]
mod tests {
    use super::*;

    const VOITURE: Adresse = Adresse([0x34, 0x38, 0x07]);
    fn hex(s: &str) -> Vec<u8> {
        (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
    }

    #[test]
    fn trames_captees_sur_l_iphone() {
        let suite = "13141516171819";
        assert_eq!(trame(&APPEL).to_vec(), hex(&format!("f90849e2c75a447ccb9ab989ed393583f1ce37{suite}")));
        for (v, d, fin) in [(0, 0, "8bdf764f"), (-4, 0, "")] {
            let t = trame(&commande(VOITURE, v, d));
            if !fin.is_empty() {
                assert_eq!(t.to_vec(), hex(&format!("f90849e2c75a447c139ab989d90132{fin}{suite}")));
            }
            assert!(vient_du_telephone(&t));
        }
        assert!(!vient_du_telephone(&hex("f90849e2c75a447c139ab989d901328bdf7600")));
        assert!(!vient_du_telephone(&[1, 2, 3]));
    }

    /// Mêmes octets que `trame_v3(message, 15)` de la version Python.
    #[test]
    fn trames_pour_windows() {
        assert_eq!(trame_a::<15>(&APPEL).to_vec(), hex("6db6430ffe6fc7d14013f93b51fa2ab4bb91b2"));
        assert_eq!(trame_a::<15>(&commande(VOITURE, 7, -7)).to_vec(), hex("6db6430ffe6fc7d19813f93b65c22d4b9529fb"));
    }

    #[test]
    fn commandes_relevees_sur_l_appli() {
        for (v, d, octet) in [(0, 0, 0x08), (4, 0, 0xC8), (6, 0, 0xE8), (-4, 0, 0x48), (0, -7, 0x0F), (0, 7, 0x07), (4, -7, 0xCF), (100, 100, 0xF7)] {
            assert_eq!(commande(VOITURE, v, d), [0x7D, 0x0E, 0x07, 0x83, 0x34, 0x38, 0x07, octet, 0x72]);
        }
        assert_eq!(commande(VOITURE, i8::MIN, i8::MIN)[7], 0x7F);
    }

    #[test]
    fn reponses_de_la_voiture() {
        assert_eq!(reponse(&hex("f0ff5c0e07833438070ea5")), Some(VOITURE));
        assert_eq!(reponse(&hex("f0ff720e07833438070e7d")), Some(VOITURE));
        assert_eq!(reponse(&hex("f0ff720e07830000000e7d")), None);
        assert_eq!(reponse(&hex("4c001005")), None);
        assert!(autre_generation(&hex("f0ff75503438070102030000000000000000")));
        assert!(autre_generation(&hex("aa111100003438850000000000000000")));
        assert!(!autre_generation(&hex("f0ff5c0e07833438070ea5")));
        assert!(!autre_generation(&hex("4c001005")));
    }
}
