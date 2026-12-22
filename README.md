# Firmas de correo · Grupo Transmeridian

Generadores de firmas de correo para las empresas del grupo. En cada página se completan los datos
(o se pega la lista desde Excel: Nombre, Apellido paterno, Apellido materno, Cargo, Correo, Celular)
y se descargan las firmas en PNG, una por una o en ZIP.

- **Grupo Transmeridian** (`/grupo-transmeridian/`): PNG de 600 × 180 px
- **Contrans** (`/contrans/`): PNG de 600 × 180 px
- **Antares Logistics** (`/antares-logistics/`): PNG de 600 × 180 px
- **Antares Aduanas** (`/antares-aduanas/`): PNG de 600 × 247 px
- **Transportes Meridian** (`/tm/`): PNG de 600 × 180 px
- **Mercator Perú** (`/mercator-peru/`): PNG de 600 × 180 px
- **Mercator Bolivia** (`/mercator-bolivia/`): PNG de 600 × 247 px
- **Transmeridian** (`/transmeridian/`): PNG de 600 × 180 px

Sitio: https://grupotransmeridian.github.io/Firmas-De-Correo/

## Acceso con contraseña
La contraseña se pide solo en la portada. Las páginas de cada empresa se abren con la sesión de la portada; si alguien entra directo a una de ellas sin haberla ingresado, lo lleva a la portada y, después de la contraseña, lo devuelve a la empresa.

Las páginas `.html` están cifradas con [StatiCrypt](https://github.com/robinmoisson/staticrypt) (AES-256) y piden contraseña al abrirse.
La contraseña es la misma para este sitio y para el otro generador del grupo, y la opción «Recordar en este equipo» la guarda 30 días.
La contraseña no se guarda en este repositorio.

Para editar una página: descífrala, haz el cambio y vuelve a cifrarla con el mismo salt, para que «Recordar» siga funcionando entre páginas:

```bash
npx staticrypt ruta/index.html --decrypt -p "CONTRASEÑA" -d .
npx staticrypt ruta/index.html -p "CONTRASEÑA" -s de96ad93423a5026ff85105b75cd1e8c --remember 30 -c false -d ruta
```
(El salt no es secreto.)
