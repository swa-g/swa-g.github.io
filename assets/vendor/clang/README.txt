A C and C++ compiler that runs in the browser, used by the C and C++ courses (/assets/cc-worker.js).

bundle.js, llvm.core*.wasm: Clang and LLD 22 compiled to WebAssembly, from the npm package @yowasp/clang (ISC licence, https://yowasp.org).
  The files are compressed with gzip here and loaded by cc-worker.js.
  Clang, LLD, LLVM: Apache License 2.0 with LLVM Exceptions, https://llvm.org/LICENSE.txt
llvm-resources.tar.gz: headers and libraries.
  wasi-libc: Apache License 2.0 with LLVM Exceptions / Apache License 2.0 / MIT, https://github.com/WebAssembly/wasi-libc (parts from musl, MIT)
  libc++, libc++abi, libunwind, compiler-rt: Apache License 2.0 with LLVM Exceptions, from wasi-sdk 34, https://github.com/WebAssembly/wasi-sdk
