# Networks that read bottle labels

Made by the PaddlePaddle authors, Apache License 2.0 (`LICENSE.txt`), and unchanged. They run on the
person's device in `src/lib/photoText.worker.ts`; `vite.config.ts` puts them into the build.

| File | What it does | From | SHA-256 |
| --- | --- | --- | --- |
| `find.onnx` | marks where print is on a photo | [PP-OCRv5_mobile_det_onnx](https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_det_onnx) | `a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d` |
| `read.onnx` | reads one line of it | [en_PP-OCRv5_mobile_rec_onnx](https://huggingface.co/PaddlePaddle/en_PP-OCRv5_mobile_rec_onnx) | `b5f833dfc5d0eb71da397b4efa06ebeee9b431b690a47d6af40d77d8eabc557f` |
| `letters.txt` | the letters it knows, in its own order | `inference.yml` next to `read.onnx` | |

To use newer ones, replace the files and change `NETWORKS` in `vite.config.ts`, so that nobody keeps the old ones.
