pub struct Canvas { pub style: u8 }
impl Canvas { pub fn set_style(&mut self, style: u8) { self.style = style; } }
pub fn render(c: &mut Canvas) { c.set_style(1); }
pub fn render2(c: &mut Canvas) { c.set_style(2); }
